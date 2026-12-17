import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';

export class VendorsController extends BaseController {
  list = this.handleRequest(async (req: Request) => {
    const { search, status } = req.query;
    
    const where: any = {};
    
    if (status && status !== 'All') {
      where.status = status;
    }
    
    if (search) {
      const searchStr = String(search);
      where.OR = [
        { name: { contains: searchStr, mode: 'insensitive' } },
        { email: { contains: searchStr, mode: 'insensitive' } },
        { contactPerson: { contains: searchStr, mode: 'insensitive' } },
        { phone: { contains: searchStr, mode: 'insensitive' } },
        { taxNumber: { contains: searchStr, mode: 'insensitive' } },
      ];
    }

    const vendors = await prisma.vendor.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { purchaseOrders: true }
        }
      }
    });
    return vendors;
  });

  get = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const vendor = await prisma.vendor.findUnique({
      where: { id },
      include: {
        purchaseOrders: {
          orderBy: { createdAt: 'desc' },
          take: 10
        },
        bills: {
          orderBy: { createdAt: 'desc' },
          take: 10
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });
    return vendor;
  });

  create = this.handleRequest(async (req: Request) => {
    const { 
      name, contactPerson, email, phone, website, taxNumber, currency, 
      paymentTerms, billingAddressLine1, billingAddressLine2, city, state, country, postcode, status 
    } = req.body;
    const vendor = await prisma.vendor.create({
      data: {
        name,
        contactPerson,
        email,
        phone,
        website,
        taxNumber,
        currency: currency || 'USD',
        paymentTerms: paymentTerms !== undefined ? Number(paymentTerms) : 30,
        billingAddressLine1,
        billingAddressLine2,
        city,
        state,
        country,
        postcode,
        status: status || 'Active'
      }
    });
    
    // Log activity
    await prisma.activity.create({
      data: {
        type: 'Created',
        message: `Vendor "${vendor.name}" was created.`,
        vendorId: vendor.id
      }
    });
    
    return vendor;
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const {
      name, contactPerson, email, phone, website, taxNumber, currency,
      paymentTerms, billingAddressLine1, billingAddressLine2, city, state, country, postcode, status
    } = req.body || {};
    const updateData: any = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (contactPerson !== undefined) updateData.contactPerson = contactPerson;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (website !== undefined) updateData.website = website;
    if (taxNumber !== undefined) updateData.taxNumber = taxNumber;
    if (currency !== undefined) updateData.currency = currency;
    if (paymentTerms !== undefined) updateData.paymentTerms = Number(paymentTerms);
    if (billingAddressLine1 !== undefined) updateData.billingAddressLine1 = billingAddressLine1;
    if (billingAddressLine2 !== undefined) updateData.billingAddressLine2 = billingAddressLine2;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (country !== undefined) updateData.country = country;
    if (postcode !== undefined) updateData.postcode = postcode;
    if (status !== undefined) updateData.status = status;

    const vendor = await prisma.vendor.update({
      where: { id },
      data: updateData
    });

    await prisma.activity.create({
      data: {
        type: 'Updated',
        message: 'Vendor details were updated.',
        vendorId: vendor.id
      }
    });

    return vendor;
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    return await prisma.vendor.delete({
      where: { id }
    });
  });

  archive = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const vendor = await prisma.vendor.update({
      where: { id },
      data: { status: 'Inactive' }
    });
    
    // Log activity
    await prisma.activity.create({
      data: {
        type: 'Updated',
        message: `Vendor was marked as Inactive/Archived.`,
        vendorId: vendor.id
      }
    });
    
    return vendor;
  });

  import = this.handleRequest(async (req: Request) => {
    const { vendors } = req.body;
    if (!Array.isArray(vendors)) {
      throw new Error('Invalid data format. Expected an array of vendors.');
    }

    const results = await Promise.all(
      vendors.map(async (v: any) => {
        try {
          if (!v?.name || typeof v.name !== 'string') {
            return { error: 'Vendor name is required', data: v };
          }
          const cleanData = {
            name: v.name.trim(),
            contactPerson: v.contactPerson || null,
            email: v.email || null,
            phone: v.phone || null,
            website: v.website || null,
            taxNumber: v.taxNumber || null,
            currency: v.currency || 'USD',
            paymentTerms: v.paymentTerms !== undefined ? Number(v.paymentTerms) : 30,
            billingAddressLine1: v.billingAddressLine1 || null,
            billingAddressLine2: v.billingAddressLine2 || null,
            city: v.city || null,
            state: v.state || null,
            country: v.country || null,
            postcode: v.postcode || null,
            status: v.status || 'Active',
          };
          return await prisma.vendor.upsert({
            where: { name: cleanData.name },
            update: cleanData,
            create: cleanData
          });
        } catch (error) {
          return { error: (error as Error).message, data: v };
        }
      })
    );

    return results;
  });
}
