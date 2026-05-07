/**
 * Authentication and registration endpoints
 */

import express, { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../utils/supabase';
import { config } from '../config';
import logger from '../utils/logger';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

function generateToken(payload: Record<string, any>): string {
  const jwtSecret: Secret = config.auth.jwtSecret;
  const options = {
    expiresIn: config.auth.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  };
  return jwt.sign(payload as string | object | Buffer, jwtSecret, options);
}

router.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const {
      tenantName,
      businessDescription,
      services,
      tone,
      goal,
      email,
      password,
      name,
      tenantId,
    } = req.body as {
      tenantName?: string;
      businessDescription?: string;
      services?: string[];
      tone?: string;
      goal?: string;
      email: string;
      password: string;
      name?: string;
      tenantId?: string;
    };

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (!tenantId && !tenantName) {
      return res.status(400).json({ error: 'tenantId or tenantName is required' });
    }

    const existingAccount = await supabase
      .from('accounts')
      .select('*')
      .eq('email', email)
      .single();

    if (existingAccount.error && existingAccount.error.code !== 'PGRST116') {
      logger.error('Error checking existing account:', existingAccount.error);
      return res.status(500).json({ error: 'Unable to validate registration' });
    }

    if (existingAccount.data) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    let targetTenantId = tenantId;
    if (!targetTenantId) {
      const newTenant = {
        id: uuidv4(),
        name: tenantName,
        business_description: businessDescription || '',
        services: services || ['sales', 'support', 'information'],
        tone: tone || 'friendly',
        goal: goal || 'maximize_sales',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: tenantData, error: tenantError } = await supabase
        .from('tenants')
        .insert([newTenant])
        .select()
        .single();

      if (tenantError || !tenantData) {
        logger.error('Error creating tenant:', tenantError);
        return res.status(500).json({ error: 'Unable to create tenant' });
      }

      targetTenantId = tenantData.id;
    } else {
      const { data: tenantData, error: tenantError } = await supabase
        .from('tenants')
        .select('id')
        .eq('id', targetTenantId)
        .single();

      if (tenantError || !tenantData) {
        return res.status(404).json({ error: 'Tenant not found' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const accountId = uuidv4();

    const newAccount = {
      id: accountId,
      tenant_id: targetTenantId,
      email,
      password_hash: passwordHash,
      name: name || '',
      role: 'admin',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: accountData, error: accountError } = await supabase
      .from('accounts')
      .insert([newAccount])
      .select('id, email, name, tenant_id, role, is_active')
      .single();

    if (accountError || !accountData) {
      logger.error('Error creating account:', accountError);
      return res.status(500).json({ error: 'Unable to create account' });
    }

    const token = generateToken({
      accountId: accountData.id,
      tenantId: accountData.tenant_id,
      email: accountData.email,
      role: accountData.role,
    });

    res.status(201).json({
      token,
      account: accountData,
    });
  } catch (error) {
    logger.error('Error registering account:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email: string; password: string };

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { data: account, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !account) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!account.is_active) {
      return res.status(403).json({ error: 'Account is disabled' });
    }

    const passwordMatch = await bcrypt.compare(password, account.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken({
      accountId: account.id,
      tenantId: account.tenant_id,
      email: account.email,
      role: account.role,
    });

    res.json({
      token,
      account: {
        id: account.id,
        email: account.email,
        name: account.name,
        tenantId: account.tenant_id,
        role: account.role,
        isActive: account.is_active,
      },
    });
  } catch (error) {
    logger.error('Error logging in:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/auth/me', authenticateToken, async (req: Request, res: Response) => {
  const authenticatedReq = req as AuthenticatedRequest;
  const user = authenticatedReq.user;

  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  res.json({ user });
});

export default router;
