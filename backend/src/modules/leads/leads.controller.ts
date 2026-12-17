import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import {
  getOwnershipFilter,
  canAssignLead,
  findScopedOrThrow,
  composeScopedWhere,
  isUnrestrictedScope,
  SAFE_USER_SELECT,
} from '../../utils/auth-helper.js';
import { isSuperRole } from '../../permissions/index.js';
import { emailService } from '../../services/email.service.js';
import { auditLog } from '../../utils/audit.js';
import { computeFollowUpDynamicStatus } from './follow-ups.controller.js';

const CANONICAL_STAGES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const;

const normalizeLeadStage = (stage?: string): string => {
  const trimmed = (stage || 'New').trim();
  if (trimmed === 'Proposal Sent') return 'Proposal';
  return trimmed;
};

export class LeadsController extends BaseController {
  private stages: string[] = [...CANONICAL_STAGES];
  getAll = this.handleRequest(async (req: Request) => {
    const { status, pipelineStage, search, page = 1, limit = 10, industryVertical, city, state } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const andClauses: any[] = [];

    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (status) andClauses.push({ status: { equals: String(status), mode: 'insensitive' } });
    if (pipelineStage) andClauses.push({ pipelineStage: { equals: String(pipelineStage), mode: 'insensitive' } });
    if (industryVertical) andClauses.push({ industryVertical: { contains: String(industryVertical), mode: 'insensitive' } });
    if (city) andClauses.push({ city: { contains: String(city), mode: 'insensitive' } });
    if (state) andClauses.push({ state: { contains: String(state), mode: 'insensitive' } });
    if (search) {
      const searchStr = String(search);
      andClauses.push({
        OR: [
          { title: { contains: searchStr, mode: 'insensitive' } },
          { companyName: { contains: searchStr, mode: 'insensitive' } },
          { contactPerson: { contains: searchStr, mode: 'insensitive' } },
          { dpiitNumber: { contains: searchStr, mode: 'insensitive' } },
          { industryVertical: { contains: searchStr, mode: 'insensitive' } },
          { website: { contains: searchStr, mode: 'insensitive' } },
          { companyUrl: { contains: searchStr, mode: 'insensitive' } },
          { email: { contains: searchStr, mode: 'insensitive' } },
          { phone: { contains: searchStr, mode: 'insensitive' } },
          { city: { contains: searchStr, mode: 'insensitive' } },
          { state: { contains: searchStr, mode: 'insensitive' } },
          { tags: { has: searchStr } }
        ]
      });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    const [rawItems, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        include: {
          assignedUser: { select: SAFE_USER_SELECT },
          activities: true,
          followUps: {
            include: {
              assignee: { select: { id: true, firstName: true, lastName: true, email: true } }
            },
            orderBy: { scheduledAt: 'desc' }
          }
        },
        orderBy: [
          { sortOrder: 'asc' },
          { updatedAt: 'desc' }
        ],
        skip,
        take: Number(limit)
      }),
      prisma.lead.count({ where })
    ]);

    const items = rawItems.map(lead => {
      const formattedFollowUps = (lead.followUps || []).map(f => ({
        ...f,
        dynamicStatus: computeFollowUpDynamicStatus(f)
      }));

      // Active follow-up is the latest pending/due_today/overdue one, or latest completed if none pending
      const activeFollowUp = formattedFollowUps.find(f => f.status === 'PENDING') || formattedFollowUps[0] || null;

      return {
        ...lead,
        followUps: formattedFollowUps,
        activeFollowUp
      };
    });

    return {
      items,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit))
      }
    };
  });

  getById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const activeUser = (req as any).user;

    const exists = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw { status: 404, message: 'Lead not found' };

    const scopedWhere = isUnrestrictedScope(ownershipFilter)
      ? { id }
      : {
          AND: [
            { id },
            {
              OR: [
                ownershipFilter,
                { followUps: { some: { assignedTo: activeUser?.id || 'none' } } },
              ],
            },
          ],
        };

    const item = await prisma.lead.findFirst({
      where: scopedWhere,
      include: {
        assignedUser: { select: SAFE_USER_SELECT },
        activities: { orderBy: { createdAt: 'desc' } },
        followUps: {
          include: {
            assignee: { select: { id: true, firstName: true, lastName: true, email: true } },
            creator: { select: { id: true, firstName: true, lastName: true, email: true } },
            linkedTodo: true
          },
          orderBy: { scheduledAt: 'desc' }
        }
      }
    });
    if (!item) {
      throw { status: 403, message: 'You do not have access to this lead' };
    }

    const formattedFollowUps = (item.followUps || []).map(f => ({
      ...f,
      dynamicStatus: computeFollowUpDynamicStatus(f)
    }));

    const pendingFollowUps = formattedFollowUps.filter(f => f.status === 'PENDING').sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
    const activeFollowUp = pendingFollowUps.length > 0 ? pendingFollowUps[0] : (formattedFollowUps.length > 0 ? formattedFollowUps[0] : null);

    return {
      ...item,
      followUps: formattedFollowUps,
      activeFollowUp
    };
  });

  create = this.handleRequest(async (req: Request) => {
    const { 
      title, companyName, contactPerson, name, company, email, phone, 
      source, pipelineStage, value, assignedUserId, priority, notes, status,
      expectedCloseDate, tags, dpiitNumber, industryVertical, altPhone, linkedinUrl, website,
      companyUrl, address, city, state, zipcode
    } = req.body;

    const finalTitle = (title || companyName || company || contactPerson || name || 'New Lead').trim();
    const finalCompanyName = (companyName || company || '')?.trim() || 'Individual Client';
    const finalContactPerson = (contactPerson || name || '')?.trim() || finalCompanyName || 'Primary Contact';
    
    // Duplicate prevention check
    const duplicateOr: any[] = [];
    if (email && email.trim()) duplicateOr.push({ email: { equals: email.trim(), mode: 'insensitive' } });
    if (phone && phone.trim()) duplicateOr.push({ phone: { equals: phone.trim(), mode: 'insensitive' } });
    if (finalCompanyName && finalContactPerson) {
      duplicateOr.push({
        AND: [
          { companyName: { equals: finalCompanyName, mode: 'insensitive' } },
          { contactPerson: { equals: finalContactPerson, mode: 'insensitive' } }
        ]
      });
    }

    if (duplicateOr.length > 0) {
      const existingLead = await prisma.lead.findFirst({ where: { OR: duplicateOr } });
      if (existingLead) {
        throw { status: 400, message: `A lead with matching details already exists (Lead ID: ${existingLead.id})` };
      }
    }

    const activeUser = (req as any).user;
    let targetAssignee: string | null = (assignedUserId && assignedUserId !== 'unassigned' && assignedUserId !== 'none') ? String(assignedUserId) : null;
    if (targetAssignee && targetAssignee !== activeUser?.id && !(await canAssignLead(activeUser))) {
      throw { status: 403, message: 'You do not have permission to assign leads to other users' };
    }
    if (!targetAssignee && activeUser && !isSuperRole(activeUser.roles || [])) {
      targetAssignee = activeUser.id;
    }

    const normalizedStage = normalizeLeadStage(pipelineStage);
    if (!this.stages.includes(normalizedStage)) {
      throw { status: 400, message: `Invalid lead stage: ${pipelineStage}` };
    }
    const parsedVal = value !== undefined && value !== '' && value !== null ? Number(value) : 0;
    if (Number.isNaN(parsedVal) || parsedVal < 0) {
      throw { status: 400, message: 'Lead value must be a non-negative number' };
    }

    const lead = await prisma.lead.create({
      data: {
        title: finalTitle,
        companyName: finalCompanyName,
        contactPerson: finalContactPerson,
        email: email || null,
        phone: phone || null,
        source: source || 'Direct Creation',
        pipelineStage: normalizedStage,
        value: parsedVal,
        assignedUser: targetAssignee ? { connect: { id: targetAssignee } } : undefined,
        priority: priority || 'Medium',
        notes,
        expectedCloseDate: (expectedCloseDate && expectedCloseDate !== "") ? new Date(expectedCloseDate) : null,
        tags: tags || [],
        status: status || 'Open',
        dpiitNumber: dpiitNumber || null,
        industryVertical: industryVertical || null,
        altPhone: altPhone || null,
        linkedinUrl: linkedinUrl || null,
        website: website || null,
        companyUrl: companyUrl || null,
        address: address || null,
        city: city || null,
        state: state || null,
        zipcode: zipcode || null
      },
      include: { assignedUser: { select: SAFE_USER_SELECT } },
    });

    if (lead.assignedUser) {
      await prisma.notification.create({ data: { userId: lead.assignedUser.id, title: 'Lead assigned', message: lead.title, type: 'lead_assigned', requestId: lead.id } });
      await emailService.sendLeadAssignment(lead.assignedUser.email, lead.title, { userId: lead.assignedUser.id, actorId: activeUser?.id, recordId: lead.id });
    }
    await prisma.crmActivity.create({ data: { actorId: activeUser?.id, leadId: lead.id, type: 'LEAD_CREATED', message: lead.title } });
    return lead;
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const existing = await findScopedOrThrow<any>(prisma.lead, id, ownershipFilter, 'Lead');

    const activeUser = (req as any).user;
    const {
      title, companyName, contactPerson, email, phone,
      source, pipelineStage, value, assignedUserId, priority, notes, status,
      expectedCloseDate, tags, dpiitNumber, industryVertical, altPhone, linkedinUrl, website,
      companyUrl, address, city, state, zipcode
    } = req.body;

    let normalizedStage: string | undefined;
    if (pipelineStage !== undefined) {
      normalizedStage = normalizeLeadStage(pipelineStage);
      if (!this.stages.includes(normalizedStage)) {
        throw { status: 400, message: `Invalid lead stage: ${pipelineStage}` };
      }
    }
    let parsedVal: number | undefined;
    if (value !== undefined && value !== '' && value !== null) {
      parsedVal = Number(value);
      if (Number.isNaN(parsedVal) || parsedVal < 0) {
        throw { status: 400, message: 'Lead value must be a non-negative number' };
      }
    }

    let targetAssignedUserId = existing.assignedUserId;
    let assignmentChanged = false;
    if (assignedUserId !== undefined) {
      const normalizedAssigned = (assignedUserId === 'unassigned' || assignedUserId === '' || assignedUserId === 'none') ? null : assignedUserId;
      if (normalizedAssigned !== existing.assignedUserId) {
        const allowed = await canAssignLead(activeUser);
        if (!allowed) {
          throw { status: 403, message: 'You do not have permission to assign or reassign leads' };
        }
        targetAssignedUserId = normalizedAssigned;
        assignmentChanged = true;
      }
    }

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        title,
        companyName,
        contactPerson,
        email,
        phone,
        source,
        pipelineStage: normalizedStage,
        value: parsedVal,
        assignedUser: targetAssignedUserId !== undefined ? (targetAssignedUserId ? { connect: { id: targetAssignedUserId } } : { disconnect: true }) : undefined,
        priority,
        notes,
        expectedCloseDate: (expectedCloseDate && expectedCloseDate !== "") ? new Date(expectedCloseDate) : undefined,
        tags: tags || undefined,
        status,
        dpiitNumber: dpiitNumber !== undefined ? dpiitNumber : undefined,
        industryVertical: industryVertical !== undefined ? industryVertical : undefined,
        altPhone: altPhone !== undefined ? altPhone : undefined,
        linkedinUrl: linkedinUrl !== undefined ? linkedinUrl : undefined,
        website: website !== undefined ? website : undefined,
        companyUrl: companyUrl !== undefined ? companyUrl : undefined,
        address: address !== undefined ? address : undefined,
        city: city !== undefined ? city : undefined,
        state: state !== undefined ? state : undefined,
        zipcode: zipcode !== undefined ? zipcode : undefined
      }
    });

    // Record immutable audit activities
    if (assignmentChanged) {
      const isReassignment = !!existing.assignedUserId;
      await prisma.crmActivity.create({
        data: {
          actorId: activeUser?.id,
          leadId: existing.id,
          type: isReassignment ? 'LEAD_REASSIGNED' : 'LEAD_ASSIGNED',
          message: isReassignment ? 'Lead ownership reassigned to new advisor' : 'Lead assigned to advisor',
          metadata: {
            previousAssignee: existing.assignedUserId,
            newAssignee: targetAssignedUserId,
            assignedBy: activeUser?.id
          }
        }
      });

      if (targetAssignedUserId && targetAssignedUserId !== activeUser?.id) {
        await prisma.notification.create({
          data: {
            userId: targetAssignedUserId,
            title: 'Lead assigned',
            message: updated.title,
            type: 'lead_assigned',
            requestId: updated.id
          }
        });
        const assigneeUser = await prisma.user.findUnique({ where: { id: targetAssignedUserId }, select: { email: true } });
        if (assigneeUser?.email) {
          await emailService.sendLeadAssignment(assigneeUser.email, updated.title, { userId: targetAssignedUserId, actorId: activeUser?.id, recordId: updated.id });
        }
      }
    }

    if (pipelineStage && pipelineStage !== existing.pipelineStage) {
      await prisma.crmActivity.create({
        data: {
          actorId: activeUser?.id,
          leadId: existing.id,
          type: 'STAGE_CHANGED',
          message: `Stage transitioned from ${existing.pipelineStage} to ${pipelineStage}`
        }
      });
    }

    if (notes && notes !== existing.notes) {
      await prisma.crmActivity.create({
        data: {
          actorId: activeUser?.id,
          leadId: existing.id,
          type: 'NOTE_ADDED',
          message: 'Note added to lead'
        }
      });
    }

    return updated;
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    await findScopedOrThrow(prisma.lead, id, ownershipFilter, 'Lead');

    return await prisma.lead.delete({
      where: { id }
    });
  });

  updateStage = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    await findScopedOrThrow(prisma.lead, id, ownershipFilter, 'Lead');

    const { pipelineStage, sortOrder } = req.body;
    const normalizedStage = normalizeLeadStage(pipelineStage);
    if (!this.stages.includes(normalizedStage)) throw { status: 400, message: `Invalid lead stage: ${pipelineStage}` };
    return await prisma.lead.update({
      where: { id },
      data: {
        pipelineStage: normalizedStage,
        sortOrder: sortOrder !== undefined ? Number(sortOrder) : undefined
      }
    });
  });

  convert = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const actorId = (req as any).user?.id;
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const lead = await findScopedOrThrow<any>(prisma.lead, id, ownershipFilter, 'Lead');
    if (lead.customerId) throw { status: 409, message: 'Lead is already converted' };

    return prisma.$transaction(async tx => {
      // Duplicate prevention: match on email, phone, or companyName
      let customer = null;
      if (lead.email) {
        customer = await tx.customer.findFirst({ where: { email: { equals: lead.email, mode: 'insensitive' } } });
      }
      if (!customer && lead.phone) {
        customer = await tx.customer.findFirst({ where: { phone: lead.phone } });
      }
      if (!customer && lead.companyName) {
        customer = await tx.customer.findFirst({ where: { companyName: { equals: lead.companyName, mode: 'insensitive' } } });
      }

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            name: lead.companyName || lead.contactPerson,
            companyName: lead.companyName,
            email: lead.email,
            phone: lead.phone,
            source: lead.source,
            status: 'Active',
            assignedUserId: lead.assignedUserId,
            address: lead.address,
          }
        });
      }

      // Check for existing primary contact
      let contact = null;
      if (lead.email) {
        contact = await tx.contact.findFirst({ where: { customerId: customer.id, email: { equals: lead.email, mode: 'insensitive' } } });
      }
      if (!contact) {
        const names = (lead.contactPerson || '').trim().split(/\s+/);
        contact = await tx.contact.create({
          data: {
            firstName: names.shift() || lead.contactPerson || 'Contact',
            lastName: names.join(' ') || '-',
            email: lead.email,
            phone: lead.phone,
            customerId: customer.id,
            assignedUserId: lead.assignedUserId,
            isPrimary: true,
          }
        });
      }

      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: {
          pipelineStage: 'Won',
          status: 'Converted',
          customerId: customer.id
        }
      });

      await tx.crmActivity.create({
        data: {
          actorId,
          customerId: customer.id,
          leadId: lead.id,
          type: 'LEAD_CONVERTED',
          message: `Lead converted to customer ${customer.name}`
        }
      });

      if (lead.assignedUserId) {
        await tx.notification.create({
          data: {
            userId: lead.assignedUserId,
            title: 'Lead won',
            message: lead.title,
            type: 'lead_won',
            requestId: lead.id
          }
        });
      }

      return { customer, contact, lead: updatedLead, leadId: lead.id };
    });
  });

  bulkAssign = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const allowed = await canAssignLead(activeUser);
    if (!allowed) {
      throw { status: 403, message: 'You do not have permission to assign or reassign leads' };
    }

    const { ids, assignedUserId } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw { status: 400, message: 'No lead IDs provided' };
    }
    const cleanIds = ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
    if (cleanIds.length === 0) throw { status: 400, message: 'No valid lead IDs provided' };

    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const where = composeScopedWhere(ownershipFilter, { id: { in: cleanIds } });
    const accessibleLeads = await prisma.lead.findMany({ where, select: { id: true, title: true } });
    const accessibleIds = accessibleLeads.map(l => l.id);

    const targetAssignee = (assignedUserId === 'unassigned' || assignedUserId === 'none' || !assignedUserId) ? null : String(assignedUserId);

    if (accessibleIds.length === 0) {
      return { success: true, count: 0 };
    }

    const result = await prisma.lead.updateMany({
      where: { id: { in: accessibleIds } },
      data: {
        assignedUserId: targetAssignee
      }
    });

    await prisma.crmActivity.createMany({
      data: accessibleIds.map(id => ({
        actorId: activeUser?.id,
        leadId: id,
        type: 'LEAD_REASSIGNED',
        message: 'Bulk lead ownership assigned',
        metadata: { newAssignee: targetAssignee, assignedBy: activeUser?.id }
      })),
      skipDuplicates: true
    });

    if (targetAssignee && targetAssignee !== activeUser?.id) {
      await prisma.notification.createMany({
        data: accessibleLeads.map(l => ({
          userId: targetAssignee,
          title: 'Lead assigned',
          message: l.title,
          type: 'lead_assigned',
          requestId: l.id
        }))
      });
    }

    return { success: true, count: result.count };
  });

  bulkDelete = this.handleRequest(async (req: Request) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw { status: 400, message: 'No lead IDs provided' };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const where = composeScopedWhere(ownershipFilter, { id: { in: ids } });

    const result = await prisma.lead.deleteMany({
      where
    });

    return { success: true, count: result.count };
  });

  bulkStatus = this.handleRequest(async (req: Request) => {
    const { ids, pipelineStage } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw { status: 400, message: 'No lead IDs provided' };
    }
    const normalizedStage = normalizeLeadStage(pipelineStage);
    if (!this.stages.includes(normalizedStage)) {
      throw { status: 400, message: `Invalid lead stage: ${pipelineStage}` };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'leads');
    const where = composeScopedWhere(ownershipFilter, { id: { in: ids } });

    const result = await prisma.lead.updateMany({
      where,
      data: {
        pipelineStage: normalizedStage
      }
    });

    return { success: true, count: result.count };
  });

  importLeads = this.handleRequest(async (req: Request) => {
    const activeUser = (req as any).user;
    const { 
      leads = [], 
      duplicateStrategy = 'skip', // 'skip' | 'update' | 'create'
      fileName = 'lead-import.csv' 
    } = req.body;

    if (!Array.isArray(leads) || leads.length === 0) {
      throw { status: 400, message: 'No leads provided for import' };
    }

    const errors: { row: number; data: any; errors: string[] }[] = [];
    const validLeads: any[] = [];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const canAssign = await canAssignLead(activeUser);
    const ownershipFilter = await getOwnershipFilter(req, 'leads');

    // Default target assignee if not admin and not explicitly set
    let defaultAssignee: string | null = null;
    if (activeUser && !isSuperRole(activeUser.roles || [])) {
      defaultAssignee = activeUser.id;
    }

    // Row-level validation
    for (let i = 0; i < leads.length; i++) {
      const item = leads[i];
      const rowNum = i + 1;
      const rowErrors: string[] = [];

      const contactPerson = (item.contactPerson || item.name || '').trim();
      const companyName = (item.companyName || item.company || '').trim();
      const email = (item.email || '').trim();
      const phone = (item.phone || '').trim();

      if (!contactPerson) rowErrors.push('Contact Person / Name is required');
      if (!companyName) rowErrors.push('Company Name is required');
      if (email && !emailRegex.test(email)) {
        rowErrors.push(`Email address '${email}' is invalid`);
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNum, data: item, errors: rowErrors });
      } else {
        const rawBudget = item.value !== undefined ? item.value : (item.budget !== undefined ? item.budget : 0);
        const parsedBudget = typeof rawBudget === 'string' ? parseFloat(rawBudget) : Number(rawBudget);
        const normalizedStage = normalizeLeadStage(item.pipelineStage || 'New');

        validLeads.push({
          originalIndex: rowNum,
          title: item.title?.trim() || `${companyName} - ${contactPerson}`,
          companyName,
          contactPerson,
          email: email || null,
          phone: phone || null,
          source: item.source?.trim() || 'Import Wizard',
          pipelineStage: this.stages.includes(normalizedStage) ? normalizedStage : 'New',
          value: isNaN(parsedBudget) || parsedBudget < 0 ? 0 : parsedBudget,
          assignedUserId: canAssign ? (item.assignedUserId || defaultAssignee) : defaultAssignee,
          priority: item.priority?.trim() || 'Medium',
          notes: item.notes?.trim() || null,
          tags: Array.isArray(item.tags) ? item.tags : (item.tags ? String(item.tags).split(',').map((t: string) => t.trim()).filter(Boolean) : []),
          status: item.status?.trim() || 'Open',
          dpiitNumber: item.dpiitNumber?.trim() || null,
          industryVertical: item.industryVertical?.trim() || null,
          altPhone: item.altPhone?.trim() || null,
          linkedinUrl: item.linkedinUrl?.trim() || null,
          website: item.website?.trim() || null,
          companyUrl: item.companyUrl?.trim() || null,
          address: item.address?.trim() || null,
          city: item.city?.trim() || null,
          state: item.state?.trim() || null,
          zipcode: item.zipcode?.trim() || null
        });
      }
    }

    if (validLeads.length === 0) {
      // Audit log failed attempt
      await auditLog(
        activeUser?.id || null,
        'LEAD_IMPORT',
        'Leads',
        JSON.stringify({
          fileName,
          duplicateStrategy,
          importedBy: activeUser?.email || 'System',
          importedById: activeUser?.id || null,
          timestamp: new Date().toISOString(),
          totalRows: leads.length,
          importedCount: 0,
          updatedCount: 0,
          skippedCount: 0,
          failedCount: errors.length,
          status: 'ALL_FAILED'
        }),
        req.ip
      );

      return {
        message: 'All rows failed validation',
        data: {
          totalRows: leads.length,
          importedCount: 0,
          updatedCount: 0,
          skippedCount: 0,
          failedCount: errors.length,
          errors,
          items: []
        }
      };
    }

    // Fetch existing leads (track assignedUserId so unauthorized updates are prevented)
    const existingLeads = await prisma.lead.findMany({
      select: {
        id: true,
        email: true,
        phone: true,
        companyName: true,
        contactPerson: true,
        assignedUserId: true,
      }
    });

    const existingEmailMap = new Map<string, typeof existingLeads[0]>();
    const existingPhoneMap = new Map<string, typeof existingLeads[0]>();
    const existingNameCompanyMap = new Map<string, typeof existingLeads[0]>();

    for (const ex of existingLeads) {
      if (ex.email) existingEmailMap.set(ex.email.toLowerCase().trim(), ex);
      if (ex.phone) {
        const cleanPhone = ex.phone.replace(/[^0-9+]/g, '').trim();
        if (cleanPhone) existingPhoneMap.set(cleanPhone, ex);
      }
      if (ex.companyName && ex.contactPerson) {
        const key = `${ex.companyName.toLowerCase().trim()}:::${ex.contactPerson.toLowerCase().trim()}`;
        existingNameCompanyMap.set(key, ex);
      }
    }

    const toCreate: any[] = [];
    const toUpdate: { existingId: string; data: any; originalIndex: number }[] = [];
    const skipped: { row: number; data: any; reason: string }[] = [];

    // Filter and categorize valid leads based on duplicateStrategy
    for (const lead of validLeads) {
      const emailKey = lead.email ? lead.email.toLowerCase().trim() : null;
      const cleanPhone = lead.phone ? lead.phone.replace(/[^0-9+]/g, '').trim() : null;
      const phoneKey = cleanPhone && cleanPhone.length >= 6 ? cleanPhone : null;
      const compPersonKey = `${lead.companyName.toLowerCase().trim()}:::${lead.contactPerson.toLowerCase().trim()}`;

      let match: typeof existingLeads[0] | undefined;
      let matchReason = '';

      if (emailKey && existingEmailMap.has(emailKey)) {
        match = existingEmailMap.get(emailKey);
        matchReason = `Existing email: ${lead.email}`;
      } else if (phoneKey && existingPhoneMap.has(phoneKey)) {
        match = existingPhoneMap.get(phoneKey);
        matchReason = `Existing phone: ${lead.phone}`;
      } else if (existingNameCompanyMap.has(compPersonKey)) {
        match = existingNameCompanyMap.get(compPersonKey);
        matchReason = `Existing Company (${lead.companyName}) + Contact (${lead.contactPerson})`;
      }

      if (match) {
        if (duplicateStrategy === 'skip') {
          skipped.push({
            row: lead.originalIndex,
            data: lead,
            reason: matchReason
          });
          continue;
        } else if (duplicateStrategy === 'update') {
          const canUpdateMatch = isUnrestrictedScope(ownershipFilter) ||
            (ownershipFilter.assignedUserId ? match.assignedUserId === ownershipFilter.assignedUserId : (match.assignedUserId === activeUser?.id || match.assignedUserId === null));
          if (!canUpdateMatch) {
            skipped.push({
              row: lead.originalIndex,
              data: lead,
              reason: 'Matched existing lead outside your access scope'
            });
            continue;
          }
          toUpdate.push({
            existingId: match.id,
            data: lead,
            originalIndex: lead.originalIndex
          });
          continue;
        }
      }

      // If no match or duplicateStrategy is 'create', add to create list
      toCreate.push(lead);
      // Also register in existing maps so within-file duplicates are properly detected
      if (emailKey) existingEmailMap.set(emailKey, { id: 'pending', email: lead.email, phone: lead.phone, companyName: lead.companyName, contactPerson: lead.contactPerson, assignedUserId: lead.assignedUserId || null });
      if (phoneKey) existingPhoneMap.set(phoneKey, { id: 'pending', email: lead.email, phone: lead.phone, companyName: lead.companyName, contactPerson: lead.contactPerson, assignedUserId: lead.assignedUserId || null });
      existingNameCompanyMap.set(compPersonKey, { id: 'pending', email: lead.email, phone: lead.phone, companyName: lead.companyName, contactPerson: lead.contactPerson, assignedUserId: lead.assignedUserId || null });
    }

    const CHUNK_SIZE = 500;
    const createdItems: any[] = [];
    const updatedItems: any[] = [];

    // Execute bulk creations in chunked transactions (Requirement 3)
    for (let c = 0; c < toCreate.length; c += CHUNK_SIZE) {
      const chunk = toCreate.slice(c, c + CHUNK_SIZE);
      await prisma.$transaction(async (tx) => {
        for (const item of chunk) {
          const { originalIndex: _originalIndex, ...leadData } = item;
          const created = await tx.lead.create({
            data: leadData,
            include: { assignedUser: { select: SAFE_USER_SELECT }, activities: true }
          });
          createdItems.push(created);

          // Requirement 4: Automatic Activity Timeline Creation with creator ID
          await tx.crmActivity.create({
            data: {
              actorId: activeUser?.id || null,
              leadId: created.id,
              type: 'LEAD_IMPORTED',
              message: `Lead imported via ${fileName} [Source: ${created.source || 'Import Wizard'}]`,
              metadata: {
                importedBy: activeUser?.email || 'System',
                importedById: activeUser?.id || null,
                fileName,
                timestamp: new Date().toISOString()
              }
            }
          });
        }
      });
    }

    // Execute updates in chunked transactions
    for (let c = 0; c < toUpdate.length; c += CHUNK_SIZE) {
      const chunk = toUpdate.slice(c, c + CHUNK_SIZE);
      await prisma.$transaction(async (tx) => {
        for (const u of chunk) {
          const { originalIndex: _originalIndex, ...leadData } = u.data;
          const updated = await tx.lead.update({
            where: { id: u.existingId },
            data: leadData,
            include: { assignedUser: { select: SAFE_USER_SELECT }, activities: true }
          });
          updatedItems.push(updated);

          // Activity record for updated lead
          await tx.crmActivity.create({
            data: {
              actorId: activeUser?.id || null,
              leadId: updated.id,
              type: 'LEAD_UPDATED',
              message: `Lead updated via Bulk Import (${fileName})`,
              metadata: {
                updatedBy: activeUser?.email || 'System',
                updatedById: activeUser?.id || null,
                fileName,
                timestamp: new Date().toISOString()
              }
            }
          });
        }
      });
    }

    // Requirement 5: Store in AuditLog table
    await auditLog(
      activeUser?.id || null,
      'LEAD_IMPORT',
      'Leads',
      JSON.stringify({
        fileName,
        duplicateStrategy,
        importedBy: activeUser?.email || 'System',
        importedById: activeUser?.id || null,
        timestamp: new Date().toISOString(),
        totalRows: leads.length,
        importedCount: createdItems.length,
        updatedCount: updatedItems.length,
        skippedCount: skipped.length,
        failedCount: errors.length
      }),
      req.ip
    );

    return {
      message: `Import processed: ${createdItems.length} created, ${updatedItems.length} updated, ${skipped.length} skipped, ${errors.length} failed.`,
      data: {
        totalRows: leads.length,
        importedCount: createdItems.length,
        updatedCount: updatedItems.length,
        skippedCount: skipped.length,
        failedCount: errors.length,
        skipped,
        errors,
        items: [...createdItems, ...updatedItems]
      }
    };
  });
}
