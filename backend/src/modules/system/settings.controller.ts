import { Request, Response } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { sendResponse, HttpStatus, getErrorMessage } from '../../utils/response.js';
import { auditLog } from '../../utils/audit.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getParam } from '../../utils/auth-helper.js';

// Currencies
export const getCurrencies = async (_req: Request, res: Response) => {
  try {
    const currencies = await prisma.currency.findMany({ orderBy: { code: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Currencies fetched', currencies);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const createCurrency = async (req: AuthRequest, res: Response) => {
  try {
    const { code, name, symbol, rate, isDefault, isActive } = req.body || {};
    const userId = req.user?.id || null;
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
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const updateCurrency = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const { code, name, symbol, rate, isDefault, isActive } = req.body || {};
    const userId = req.user?.id || null;

    const data: Record<string, string | boolean> = {};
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
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const deleteCurrency = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const userId = req.user?.id || null;

    const currency = await prisma.currency.delete({ where: { id } });
    await auditLog(userId, 'DELETE_CURRENCY', 'SYSTEM', `Deleted currency ${currency.code}`);

    return sendResponse(res, HttpStatus.OK, 'Currency deleted');
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

// Tax Rates
export const getTaxRates = async (_req: Request, res: Response) => {
  try {
    const rates = await prisma.taxRate.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Tax rates fetched', rates);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const createTaxRate = async (req: AuthRequest, res: Response) => {
  try {
    const { name, rate: rawRate, isActive } = req.body || {};
    const userId = req.user?.id || null;
    if (typeof name !== 'string' || !name.trim()) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Tax rate name is required');
    }
    const numRate = Number(rawRate);
    if (!Number.isFinite(numRate) || numRate < 0 || numRate > 100) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Tax rate must be between 0 and 100');
    }

    const rate = await prisma.taxRate.create({
      data: {
        name: name.trim(),
        rate: numRate.toFixed(2),
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      },
    });
    await auditLog(userId, 'CREATE_TAX_RATE', 'SYSTEM', `Created tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.CREATED, 'Tax rate created', rate);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const updateTaxRate = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const { name, rate: rawRate, isActive } = req.body || {};
    const userId = req.user?.id || null;

    const data: Record<string, string | boolean> = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'Tax rate name cannot be empty');
      }
      data.name = name.trim();
    }
    if (rawRate !== undefined) {
      const numRate = Number(rawRate);
      if (!Number.isFinite(numRate) || numRate < 0 || numRate > 100) {
        return sendResponse(res, HttpStatus.BAD_REQUEST, 'Tax rate must be between 0 and 100');
      }
      data.rate = numRate.toFixed(2);
    }
    if (isActive !== undefined) {
      data.isActive = Boolean(isActive);
    }

    const rate = await prisma.taxRate.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_TAX_RATE', 'SYSTEM', `Updated tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.OK, 'Tax rate updated', rate);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const deleteTaxRate = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const userId = req.user?.id || null;

    const rate = await prisma.taxRate.delete({ where: { id } });
    await auditLog(userId, 'DELETE_TAX_RATE', 'SYSTEM', `Deleted tax rate ${rate.name}`);

    return sendResponse(res, HttpStatus.OK, 'Tax rate deleted');
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

// Email Templates
export const getEmailTemplates = async (_req: Request, res: Response) => {
  try {
    const templates = await prisma.emailTemplate.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Email templates fetched', templates);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const createEmailTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const { name, subject, body } = req.body || {};
    const userId = req.user?.id || null;
    if (typeof name !== 'string' || !name.trim() || typeof subject !== 'string' || !subject.trim() || typeof body !== 'string') {
      return sendResponse(res, HttpStatus.BAD_REQUEST, 'Name, subject, and body are required');
    }

    const template = await prisma.emailTemplate.create({
      data: {
        name: name.trim(),
        subject: subject.trim(),
        body,
      },
    });
    await auditLog(userId, 'CREATE_EMAIL_TEMPLATE', 'SYSTEM', `Created email template ${template.name}`);

    return sendResponse(res, HttpStatus.CREATED, 'Email template created', template);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const updateEmailTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const { name, subject, body } = req.body || {};
    const userId = req.user?.id || null;

    const data: Record<string, string> = {};
    if (typeof name === 'string' && name.trim()) data.name = name.trim();
    if (typeof subject === 'string' && subject.trim()) data.subject = subject.trim();
    if (typeof body === 'string') data.body = body;

    const template = await prisma.emailTemplate.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_EMAIL_TEMPLATE', 'SYSTEM', `Updated email template ${template.name}`);

    return sendResponse(res, HttpStatus.OK, 'Email template updated', template);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const deleteEmailTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const userId = req.user?.id || null;

    const template = await prisma.emailTemplate.delete({ where: { id } });
    await auditLog(userId, 'DELETE_EMAIL_TEMPLATE', 'SYSTEM', `Deleted email template ${template.name}`);

    return sendResponse(res, HttpStatus.OK, 'Email template deleted');
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

// Number Series
export const getNumberSeries = async (_req: Request, res: Response) => {
  try {
    const series = await prisma.numberSeries.findMany({ orderBy: { name: 'asc' } });
    return sendResponse(res, HttpStatus.OK, 'Number series fetched', series);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

export const updateNumberSeries = async (req: AuthRequest, res: Response) => {
  try {
    const id = getParam(req, 'id');
    const { prefix, lastNumber, nextNumber, padding, isActive } = req.body || {};
    const data: Record<string, string | number | boolean> = {};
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
    const userId = req.user?.id || null;

    const series = await prisma.numberSeries.update({ where: { id }, data });
    await auditLog(userId, 'UPDATE_NUMBER_SERIES', 'SYSTEM', `Updated number series ${series.name}`);

    return sendResponse(res, HttpStatus.OK, 'Number series updated', series);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};

const ALLOWED_SERIES_KEYS = new Set(['rcp', 'invoice', 'quotation', 'order', 'ticket', 'purchase_order', 'goods_receipt', 'bill', 'po', 'lead']);

export const getNextNumber = async (req: Request, res: Response) => {
  try {
    const key = getParam(req, 'key').trim().toLowerCase();
    if (!ALLOWED_SERIES_KEYS.has(key)) {
      return sendResponse(res, HttpStatus.BAD_REQUEST, `Unsupported number series key: ${getParam(req, 'key')}`);
    }
    const formatted = await getAndIncrementNextNumber(key);
    return sendResponse(res, HttpStatus.OK, 'Next number fetched', formatted);
  } catch (error: unknown) {
    return sendResponse(res, HttpStatus.INTERNAL_SERVER_ERROR, getErrorMessage(error));
  }
};
