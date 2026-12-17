import { Request, Response } from 'express';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus } from '../../utils/response.js';
import { auditLog } from '../../utils/audit.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';

// Currencies
export const getCurrencies = async (req: Request, res: Response) => {
  try {
    const currencies = await prisma.currency.findMany({ orderBy: { code: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Currencies fetched', currencies);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const createCurrency = async (req: Request, res: Response) => {
  try {
    const { code, name, symbol, rate, isDefault, isActive } = req.body || {};
    const userId = (req as any).user?.id || null;
    if (!code || !name || !symbol) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Code, name, and symbol are required');
    }
    const numRate = rate !== undefined ? Number(rate) : 1;
    if (!Number.isFinite(numRate) || numRate <= 0) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Exchange rate must be greater than zero');
    }

    if (isDefault) {
      await prisma.currency.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    }

    const currency = await prisma.currency.create({
      data: {
        code: String(code).trim().toUpperCase(),
        name: String(name).trim(),
        symbol: String(symbol).trim(),
        rate: numRate.toFixed(6),
        isDefault: Boolean(isDefault),
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      }
    });
    await auditLog(userId, 'CREATE_CURRENCY', 'SYSTEM', `Created currency ${currency.code}`);

    return sendResponse(res, HttpStatus.CREATED, 'Currency created', currency);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const updateCurrency = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { code, name, symbol, rate, isDefault, isActive } = req.body || {};
    const userId = (req as any).user?.id || null;

    const data: Record<string, any> = {};
    if (code !== undefined) data.code = String(code).trim().toUpperCase();
    if (name !== undefined) data.name = String(name).trim();
    if (symbol !== undefined) data.symbol = String(symbol).trim();
    if (rate !== undefined) {
      const numRate = Number(rate);
      if (!Number.isFinite(numRate) || numRate <= 0) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'Exchange rate must be greater than zero');
      }
      data.rate = numRate.toFixed(6);
    }
    if (isDefault !== undefined) data.isDefault = Boolean(isDefault);
    if (isActive !== undefined) data.isActive = Boolean(isActive);

    if (data.isDefault) {
      await prisma.currency.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    }

    const currency = await prisma.currency.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_CURRENCY', 'SYSTEM', `Updated currency ${currency.code}`);

    return sendResponse(res, HttpStatus.OK, 'Currency updated', currency);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const deleteCurrency = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id || null;

    const currency = await prisma.currency.delete({ where: { id } });
    await auditLog(userId, 'DELETE_CURRENCY', 'SYSTEM', `Deleted currency ${currency.code}`);

    return sendResponse(res, HttpStatus.OK, 'Currency deleted');
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

// Tax Rates
export const getTaxRates = async (req: Request, res: Response) => {
  try {
    const rates = await prisma.taxRate.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Tax rates fetched', rates);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const createTaxRate = async (req: Request, res: Response) => {
  try {
    const data = req.body;
    const userId = (req as any).user?.id || null;

    const rate = await prisma.taxRate.create({ data });
    await auditLog(userId, 'CREATE_TAX_RATE', 'SYSTEM', `Created tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.CREATED, 'Tax rate created', rate);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const updateTaxRate = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const userId = (req as any).user?.id || null;

    const rate = await prisma.taxRate.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_TAX_RATE', 'SYSTEM', `Updated tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.OK, 'Tax rate updated', rate);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const deleteTaxRate = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id || null;

    const rate = await prisma.taxRate.delete({ where: { id } });
    await auditLog(userId, 'DELETE_TAX_RATE', 'SYSTEM', `Deleted tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.OK, 'Tax rate deleted');
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

// Email Templates
export const getEmailTemplates = async (req: Request, res: Response) => {
  try {
    const templates = await prisma.emailTemplate.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Email templates fetched', templates);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const createEmailTemplate = async (req: Request, res: Response) => {
  try {
    const data = req.body;
    const userId = (req as any).user?.id || null;

    const template = await prisma.emailTemplate.create({ data });
    await auditLog(userId, 'CREATE_EMAIL_TEMPLATE', 'SYSTEM', `Created email template ${template.name}`);

    return sendResponse(res, HttpStatus.CREATED, 'Email template created', template);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const updateEmailTemplate = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const userId = (req as any).user?.id || null;

    const template = await prisma.emailTemplate.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_EMAIL_TEMPLATE', 'SYSTEM', `Updated email template ${template.name}`);

    return sendResponse(res, HttpStatus.OK, 'Email template updated', template);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const deleteEmailTemplate = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id || null;

    const template = await prisma.emailTemplate.delete({ where: { id } });
    await auditLog(userId, 'DELETE_EMAIL_TEMPLATE', 'SYSTEM', `Deleted email template ${template.name}`);

    return sendResponse(res, HttpStatus.OK, 'Email template deleted');
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

// Number Series
export const getNumberSeries = async (req: Request, res: Response) => {
  try {
    const series = await prisma.numberSeries.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Number series fetched', series);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

export const updateNumberSeries = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { prefix, lastNumber, nextNumber, padding, isActive } = req.body || {};
    const data: Record<string, any> = {};
    if (typeof prefix === 'string') data.prefix = prefix.trim();
    if (typeof isActive === 'boolean') data.isActive = isActive;
    const rawNum = lastNumber !== undefined ? lastNumber : (nextNumber !== undefined ? Number(nextNumber) - 1 : undefined);
    if (rawNum !== undefined) {
      const parsed = Number(rawNum);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'lastNumber must be a non-negative integer');
      }
      data.lastNumber = parsed;
    }
    if (padding !== undefined) {
      const parsedPad = Number(padding);
      if (!Number.isInteger(parsedPad) || parsedPad < 1 || parsedPad > 12) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'padding must be between 1 and 12');
      }
      data.padding = parsedPad;
    }
    const userId = (req as any).user?.id || null;

    const series = await prisma.numberSeries.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_NUMBER_SERIES', 'SYSTEM', `Updated number series ${series.name}`);

    return sendResponse(res, HttpStatus.OK, 'Number series updated', series);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};

const ALLOWED_SERIES_KEYS = new Set(['rcp', 'invoice', 'quotation', 'order', 'ticket', 'purchase_order', 'goods_receipt', 'bill', 'po', 'lead']);

export const getNextNumber = async (req: Request, res: Response) => {
  try {
    const key = String(req.params.key || '').trim().toLowerCase();
    if (!ALLOWED_SERIES_KEYS.has(key)) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, `Unsupported number series key: ${req.params.key}`);
    }
    const formatted = await getAndIncrementNextNumber(key);
    return sendResponse(res, HttpStatus.OK, 'Next number fetched', formatted);
  } catch (error: any) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, error.message);
  }
};
