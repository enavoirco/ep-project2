import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  BillboardLocation,
  Lead,
  LeadNote,
  FollowUp,
  Customer,
  Enquiry,
  ActivityLog,
  CompanySettings,
  DashboardStats,
  LeadStatus,
} from '../../src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'bhagyalaxmi-data')
    : path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

export interface AdminRecord {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: 'super_admin' | 'admin' | 'manager';
  created_at: string;
}

export interface DatabaseSchema {
  admins: AdminRecord[];
  locations: BillboardLocation[];
  leads: Lead[];
  lead_notes: LeadNote[];
  follow_ups: FollowUp[];
  customers: Customer[];
  enquiries: Enquiry[];
  activity_logs: ActivityLog[];
  settings: CompanySettings;
}

function generateId(prefix: string = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

function emptyToNull(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullToUndefined<T>(value: T | null | undefined): T | undefined {
  return value === null ? undefined : value;
}

function mapLocationRow(row: any): BillboardLocation {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: row.city,
    area: row.area,
    address: row.address,
    maps_url: row.maps_url || '',
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined,
    type: row.type,
    dimensions: row.dimensions,
    orientation: row.orientation || '',
    traffic_estimate: row.traffic_estimate || '',
    visibility: row.visibility || '',
    lighting: row.lighting || 'Front-lit',
    price: Number(row.price ?? 0),
    availability: row.availability || 'Available',
    images: Array.isArray(row.images) ? row.images : [],
    description: row.description || '',
    landmarks: Array.isArray(row.landmarks) ? row.landmarks : [],
    audience_info: row.audience_info || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapLeadRow(row: any): Lead {
  return {
    id: row.id,
    name: row.name,
    company: row.company || 'Individual / Business',
    phone: row.phone,
    email: row.email,
    whatsapp: nullToUndefined(row.whatsapp),
    location_id: nullToUndefined(row.location_id),
    location_name: nullToUndefined(row.location_name),
    campaign_type: nullToUndefined(row.campaign_type),
    budget: nullToUndefined(row.budget),
    start_date: nullToUndefined(row.start_date),
    end_date: nullToUndefined(row.end_date),
    message: nullToUndefined(row.message),
    source: row.source || 'Website',
    status: row.status || 'New',
    priority: row.priority || 'Medium',
    assigned_to: nullToUndefined(row.assigned_to),
    follow_up_date: nullToUndefined(row.follow_up_date),
    notes: nullToUndefined(row.notes),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapFollowUpRow(row: any): FollowUp {
  return {
    id: row.id,
    lead_id: row.lead_id,
    lead_name: row.lead_name,
    lead_company: nullToUndefined(row.lead_company),
    lead_phone: row.lead_phone,
    title: row.title,
    due_date: row.due_date,
    status: row.status || 'Pending',
    notes: nullToUndefined(row.notes),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapCustomerRow(row: any): Customer {
  return {
    id: row.id,
    name: row.name,
    company: row.company || 'Individual',
    phone: row.phone,
    email: row.email,
    address: nullToUndefined(row.address),
    notes: nullToUndefined(row.notes),
    lead_id: nullToUndefined(row.lead_id),
    total_spend: Number(row.total_spend ?? 0),
    status: row.status || 'Active',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapEnquiryRow(row: any): Enquiry {
  return {
    id: row.id,
    lead_id: row.lead_id,
    location_id: nullToUndefined(row.location_id),
    location_name: nullToUndefined(row.location_name),
    form_type: row.form_type,
    payload: row.payload || {},
    created_at: row.created_at,
  };
}

function mapSettingsRow(row: any): CompanySettings {
  return {
    company_name: row.company_name,
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    address: row.address,
    maps_url: row.maps_url || '',
    instagram: nullToUndefined(row.instagram),
    facebook: nullToUndefined(row.facebook),
    linkedin: nullToUndefined(row.linkedin),
    website_logo: nullToUndefined(row.website_logo),
    primary_cta_text: row.primary_cta_text || 'Get a Quote',
    updated_at: row.updated_at,
  };
}

const DEFAULT_SETTINGS: CompanySettings = {
  company_name: 'Bhagyalaxmi Billboards',
  phone: '+91 98450 12345',
  whatsapp: '+91 98450 12345',
  email: 'contact@bhagyalaxmibillboards.com',
  address: 'Bhagyalaxmi Complex, Main Road, Near Super Market, Kalaburagi, Karnataka 585101',
  maps_url: 'https://maps.google.com/?q=Super+Market+Kalaburagi',
  instagram: 'https://instagram.com/bhagyalaxmi_billboards',
  facebook: 'https://facebook.com/bhagyalaxmibillboards',
  linkedin: 'https://linkedin.com/company/bhagyalaxmi-billboards',
  website_logo: '',
  primary_cta_text: 'Get a Quote',
  updated_at: new Date().toISOString(),
};

function buildDefaultAdmin(): AdminRecord {
  let adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 12) {
    adminPassword = crypto.randomBytes(18).toString('base64url');
    console.warn(
      '[Database] ADMIN_PASSWORD is not set or under 12 chars; initialized default admin with an ephemeral password. Set ADMIN_PASSWORD in env to configure admin login.'
    );
  }

  return {
    id: 'adm_001',
    email: process.env.ADMIN_EMAIL || 'admin@bhagyalaxmi.com',
    password_hash: bcrypt.hashSync(adminPassword, 10),
    name: 'Operations Director',
    role: 'super_admin',
    created_at: new Date('2026-01-01T00:00:00Z').toISOString(),
  };
}

class Database {
  private data: DatabaseSchema;
  private supabase: SupabaseClient | null = null;
  private supabaseInitPromise: Promise<void> | null = null;

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL?.trim();
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.data = this.getDefaultSchema();
    } else {
      this.data = this.getDefaultSchema();
      this.initLocalFile();
    }
  }

  public isSupabaseEnabled(): boolean {
    return Boolean(this.supabase);
  }

  private getDefaultSchema(): DatabaseSchema {
    return {
      admins: [buildDefaultAdmin()],
      locations: [],
      leads: [],
      lead_notes: [],
      follow_ups: [],
      customers: [],
      enquiries: [],
      activity_logs: [],
      settings: DEFAULT_SETTINGS,
    };
  }

  private initLocalFile() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        const hasOldData =
          JSON.stringify(parsed).toLowerCase().includes('bengaluru') ||
          JSON.stringify(parsed).toLowerCase().includes('marathahalli');
        if (hasOldData) {
          console.log('Detected legacy location data, migrating database to Kalaburagi, Karnataka...');
          this.data = this.getDefaultSchema();
          this.saveLocalFile();
        } else {
          this.data = {
            ...this.getDefaultSchema(),
            ...parsed,
          };
        }
      } else {
        this.saveLocalFile();
      }
    } catch (err) {
      console.error('Failed to load database file, resetting to initial schema:', err);
      this.data = this.getDefaultSchema();
      this.saveLocalFile();
    }
  }

  private saveLocalFile() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = `${DB_FILE}.tmp.${Date.now()}`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.error('Critical database write error:', err);
    }
  }

  private async ensureSupabaseReady(): Promise<SupabaseClient> {
    if (!this.supabase) {
      throw new Error('Supabase client is not configured');
    }

    if (!this.supabaseInitPromise) {
      this.supabaseInitPromise = this.bootstrapSupabase().catch(err => {
        this.supabaseInitPromise = null;
        throw err;
      });
    }

    await this.supabaseInitPromise;
    return this.supabase;
  }

  private async bootstrapSupabase(): Promise<void> {
    const client = this.supabase!;

    const { data: settingsRow, error: settingsReadErr } = await client
      .from('company_settings')
      .select('id')
      .eq('id', 1)
      .maybeSingle();

    if (settingsReadErr) {
      throw new Error(
        `Supabase query failed (${settingsReadErr.message}). Ensure supabase/migrations/01_init.sql has been executed.`
      );
    }

    if (!settingsRow) {
      const { error: settingsInsertErr } = await client.from('company_settings').insert({
        id: 1,
        ...DEFAULT_SETTINGS,
      });
      if (settingsInsertErr) {
        throw new Error(`Failed to initialize company_settings: ${settingsInsertErr.message}`);
      }
    }

    const { data: existingAdmins, error: adminsErr } = await client
      .from('admins')
      .select('*');

    if (adminsErr) {
      throw new Error(
        `Supabase admins table query failed (${adminsErr.message}). Ensure supabase/migrations/01_init.sql has been executed.`
      );
    }

    const envEmail = process.env.ADMIN_EMAIL?.trim();
    const envPassword = process.env.ADMIN_PASSWORD;
    const primaryAdmin = existingAdmins?.find(a => a.id === 'adm_001');

    if (envEmail && envPassword && envPassword.length >= 12) {
      const needsSync =
        !primaryAdmin ||
        primaryAdmin.email.toLowerCase() !== envEmail.toLowerCase() ||
        !bcrypt.compareSync(envPassword, primaryAdmin.password_hash);

      if (needsSync) {
        const { error: upsertErr } = await client.from('admins').upsert(
          {
            id: 'adm_001',
            email: envEmail,
            password_hash: bcrypt.hashSync(envPassword, 10),
            name: primaryAdmin?.name || 'Operations Director',
            role: primaryAdmin?.role || 'super_admin',
            created_at: primaryAdmin?.created_at || new Date('2026-01-01T00:00:00Z').toISOString(),
          },
          { onConflict: 'id' }
        );
        if (upsertErr) {
          throw new Error(`Failed to sync admin account: ${upsertErr.message}`);
        }
      }
    } else if (!existingAdmins || existingAdmins.length === 0) {
      const fallbackAdmin = buildDefaultAdmin();
      const { error: insertAdminErr } = await client.from('admins').insert(fallbackAdmin);
      if (insertAdminErr) {
        throw new Error(`Failed to initialize default admin: ${insertAdminErr.message}`);
      }
    }
  }

  public async checkConnection(): Promise<{ backend: 'supabase' | 'local-json'; connected: boolean; error?: string }> {
    if (!this.supabase) {
      return { backend: 'local-json', connected: true };
    }
    try {
      await this.ensureSupabaseReady();
      return { backend: 'supabase', connected: true };
    } catch (err: any) {
      return {
        backend: 'supabase',
        connected: false,
        error: err?.message || 'Unknown Supabase connection error',
      };
    }
  }

  // --- LOG ACTIVITY ---
  public async logActivity(
    adminId: string,
    adminName: string,
    action: string,
    entityType: ActivityLog['entity_type'],
    entityId: string | undefined,
    description: string
  ): Promise<ActivityLog> {
    const log: ActivityLog = {
      id: generateId('act'),
      admin_id: adminId,
      admin_name: adminName,
      action,
      entity_type: entityType,
      entity_id: entityId,
      description,
      created_at: new Date().toISOString(),
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { error } = await client.from('activity_logs').insert({
        ...log,
        entity_id: log.entity_id ?? null,
      });
      if (error) {
        console.error('Failed to insert activity log:', error.message);
      }
      return log;
    }

    this.data.activity_logs.unshift(log);
    if (this.data.activity_logs.length > 200) {
      this.data.activity_logs = this.data.activity_logs.slice(0, 200);
    }
    this.saveLocalFile();
    return log;
  }

  // --- ADMINS ---
  public async getAdminByEmail(email: string): Promise<AdminRecord | undefined> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('admins').select('*');
      if (error) throw new Error(error.message);
      return (data || []).find(a => a.email.toLowerCase() === email.toLowerCase());
    }
    return this.data.admins.find(a => a.email.toLowerCase() === email.toLowerCase());
  }

  public async getAdminById(id: string): Promise<AdminRecord | undefined> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('admins').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return data || undefined;
    }
    return this.data.admins.find(a => a.id === id);
  }

  // --- SETTINGS ---
  public async getSettings(): Promise<CompanySettings> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('company_settings').select('*').eq('id', 1).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapSettingsRow(data) : DEFAULT_SETTINGS;
    }
    return this.data.settings;
  }

  public async updateSettings(
    updates: Partial<CompanySettings>,
    adminId?: string,
    adminName?: string
  ): Promise<CompanySettings> {
    const cleanUpdates = { ...updates } as Record<string, any>;
    delete cleanUpdates.id;

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const payload = {
        ...cleanUpdates,
        updated_at: new Date().toISOString(),
      };
      const { data, error } = await client
        .from('company_settings')
        .update(payload)
        .eq('id', 1)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Updated Company Settings',
          'settings',
          undefined,
          'Modified contact and branding details'
        );
      }
      return mapSettingsRow(data);
    }

    this.data.settings = {
      ...this.data.settings,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.saveLocalFile();
    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Updated Company Settings',
        'settings',
        undefined,
        'Modified contact and branding details'
      );
    }
    return this.data.settings;
  }

  // --- LOCATIONS ---
  public async getLocations(): Promise<BillboardLocation[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('locations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map(mapLocationRow);
    }
    return [...this.data.locations];
  }

  public async getLocationById(idOrSlug: string): Promise<BillboardLocation | undefined> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data: byId, error: byIdErr } = await client
        .from('locations')
        .select('*')
        .eq('id', idOrSlug)
        .maybeSingle();
      if (byIdErr) throw new Error(byIdErr.message);
      if (byId) return mapLocationRow(byId);

      const { data: bySlug, error: bySlugErr } = await client
        .from('locations')
        .select('*')
        .eq('slug', idOrSlug)
        .maybeSingle();
      if (bySlugErr) throw new Error(bySlugErr.message);
      return bySlug ? mapLocationRow(bySlug) : undefined;
    }
    return this.data.locations.find(l => l.id === idOrSlug || l.slug === idOrSlug);
  }

  public async createLocation(
    loc: Omit<BillboardLocation, 'id' | 'created_at' | 'updated_at'>,
    adminId?: string,
    adminName?: string
  ): Promise<BillboardLocation> {
    const id = generateId('loc');
    const slug = loc.slug || loc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const now = new Date().toISOString();
    const newLoc: BillboardLocation = {
      ...loc,
      id,
      slug,
      created_at: now,
      updated_at: now,
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('locations')
        .insert({
          ...newLoc,
          latitude: newLoc.latitude ?? null,
          longitude: newLoc.longitude ?? null,
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      const created = mapLocationRow(data);
      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Added Location',
          'location',
          id,
          `Added billboard "${created.name}" in ${created.area}, ${created.city}`
        );
      }
      return created;
    }

    this.data.locations.unshift(newLoc);
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Added Location',
        'location',
        id,
        `Added billboard "${newLoc.name}" in ${newLoc.area}, ${newLoc.city}`
      );
    }
    return newLoc;
  }

  public async updateLocation(
    id: string,
    updates: Partial<BillboardLocation>,
    adminId?: string,
    adminName?: string
  ): Promise<BillboardLocation | null> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const cleanUpdates = { ...updates } as Record<string, any>;
      delete cleanUpdates.id;
      delete cleanUpdates.created_at;
      cleanUpdates.updated_at = new Date().toISOString();

      const { data, error } = await client
        .from('locations')
        .update(cleanUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;

      const updated = mapLocationRow(data);
      if (adminId && adminName) {
        await this.logActivity(adminId, adminName, 'Updated Location', 'location', id, `Updated location "${updated.name}"`);
      }
      return updated;
    }

    const idx = this.data.locations.findIndex(l => l.id === id);
    if (idx === -1) return null;

    const current = this.data.locations[idx];
    const updated: BillboardLocation = {
      ...current,
      ...updates,
      id: current.id,
      updated_at: new Date().toISOString(),
    };
    this.data.locations[idx] = updated;
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(adminId, adminName, 'Updated Location', 'location', id, `Updated location "${updated.name}"`);
    }
    return updated;
  }

  public async deleteLocation(id: string, adminId?: string, adminName?: string): Promise<boolean> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const existing = await this.getLocationById(id);
      if (!existing) return false;

      // Preserve historical location name on any existing CRM leads before removing FK
      const { error: leadUpdateErr } = await client
        .from('leads')
        .update({
          location_name: `${existing.name} (Archived)`,
          location_id: null,
        })
        .eq('location_id', id);
      if (leadUpdateErr) throw new Error(leadUpdateErr.message);

      const { error: deleteErr } = await client.from('locations').delete().eq('id', id);
      if (deleteErr) throw new Error(deleteErr.message);

      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Deleted Location',
          'location',
          id,
          `Deleted billboard "${existing.name}"`
        );
      }
      return true;
    }

    const idx = this.data.locations.findIndex(l => l.id === id);
    if (idx === -1) return false;

    const locToDelete = this.data.locations[idx];

    this.data.leads.forEach(lead => {
      if (lead.location_id === id) {
        lead.location_name = `${locToDelete.name} (Archived)`;
        lead.location_id = undefined;
      }
    });

    this.data.locations.splice(idx, 1);
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Deleted Location',
        'location',
        id,
        `Deleted billboard "${locToDelete.name}"`
      );
    }
    return true;
  }

  // --- LEADS ---
  public async getLeads(): Promise<Lead[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('leads').select('*').order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map(mapLeadRow);
    }
    return [...this.data.leads];
  }

  public async getLeadById(id: string): Promise<Lead | undefined> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('leads').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapLeadRow(data) : undefined;
    }
    return this.data.leads.find(l => l.id === id);
  }

  public async createLead(
    leadData: Omit<Lead, 'id' | 'created_at' | 'updated_at'>,
    adminId?: string,
    adminName?: string
  ): Promise<Lead> {
    const id = generateId('lead');
    const now = new Date().toISOString();
    const newLead: Lead = {
      ...leadData,
      id,
      created_at: now,
      updated_at: now,
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('leads')
        .insert({
          ...newLead,
          whatsapp: emptyToNull(newLead.whatsapp),
          location_id: emptyToNull(newLead.location_id),
          location_name: emptyToNull(newLead.location_name),
          campaign_type: emptyToNull(newLead.campaign_type),
          budget: emptyToNull(newLead.budget),
          start_date: emptyToNull(newLead.start_date),
          end_date: emptyToNull(newLead.end_date),
          message: emptyToNull(newLead.message),
          assigned_to: emptyToNull(newLead.assigned_to),
          follow_up_date: emptyToNull(newLead.follow_up_date),
          notes: emptyToNull(newLead.notes),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      const created = mapLeadRow(data);

      if (created.follow_up_date) {
        await this.createFollowUp({
          lead_id: id,
          lead_name: created.name,
          lead_company: created.company,
          lead_phone: created.phone,
          title: `Initial follow-up with ${created.name}`,
          due_date: created.follow_up_date,
          status: 'Pending',
          notes: created.notes || 'Scheduled upon lead creation',
        });
      }

      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Created Lead',
          'lead',
          id,
          `Created lead for "${created.name}" (${created.company})`
        );
      } else {
        await this.logActivity(
          'system',
          'System Automation',
          'New Website Lead',
          'lead',
          id,
          `New lead received from "${created.name}" via ${created.source}`
        );
      }
      return created;
    }

    this.data.leads.unshift(newLead);

    if (newLead.follow_up_date) {
      await this.createFollowUp({
        lead_id: id,
        lead_name: newLead.name,
        lead_company: newLead.company,
        lead_phone: newLead.phone,
        title: `Initial follow-up with ${newLead.name}`,
        due_date: newLead.follow_up_date,
        status: 'Pending',
        notes: newLead.notes || 'Scheduled upon lead creation',
      });
    }

    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Created Lead',
        'lead',
        id,
        `Created lead for "${newLead.name}" (${newLead.company})`
      );
    } else {
      await this.logActivity(
        'system',
        'System Automation',
        'New Website Lead',
        'lead',
        id,
        `New lead received from "${newLead.name}" via ${newLead.source}`
      );
    }
    return newLead;
  }

  public async updateLead(
    id: string,
    updates: Partial<Lead>,
    adminId?: string,
    adminName?: string
  ): Promise<Lead | null> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const existing = await this.getLeadById(id);
      if (!existing) return null;

      const cleanUpdates = { ...updates } as Record<string, any>;
      delete cleanUpdates.id;
      delete cleanUpdates.created_at;
      if ('start_date' in cleanUpdates) cleanUpdates.start_date = emptyToNull(cleanUpdates.start_date);
      if ('end_date' in cleanUpdates) cleanUpdates.end_date = emptyToNull(cleanUpdates.end_date);
      if ('follow_up_date' in cleanUpdates) cleanUpdates.follow_up_date = emptyToNull(cleanUpdates.follow_up_date);
      if ('location_id' in cleanUpdates) cleanUpdates.location_id = emptyToNull(cleanUpdates.location_id);
      cleanUpdates.updated_at = new Date().toISOString();

      const { data, error } = await client
        .from('leads')
        .update(cleanUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;

      const updated = mapLeadRow(data);
      if (adminId && adminName) {
        const msg =
          existing.status !== updated.status
            ? `Changed lead "${updated.name}" status from ${existing.status} to ${updated.status}`
            : `Updated details for lead "${updated.name}"`;
        await this.logActivity(adminId, adminName, 'Updated Lead', 'lead', id, msg);
      }
      return updated;
    }

    const idx = this.data.leads.findIndex(l => l.id === id);
    if (idx === -1) return null;

    const current = this.data.leads[idx];
    const prevStatus = current.status;
    const updated: Lead = {
      ...current,
      ...updates,
      id: current.id,
      updated_at: new Date().toISOString(),
    };
    this.data.leads[idx] = updated;
    this.saveLocalFile();

    if (adminId && adminName) {
      const msg =
        prevStatus !== updated.status
          ? `Changed lead "${updated.name}" status from ${prevStatus} to ${updated.status}`
          : `Updated details for lead "${updated.name}"`;
      await this.logActivity(adminId, adminName, 'Updated Lead', 'lead', id, msg);
    }
    return updated;
  }

  public async deleteLead(id: string, adminId?: string, adminName?: string): Promise<boolean> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const existing = await this.getLeadById(id);
      if (!existing) return false;

      const { error } = await client.from('leads').delete().eq('id', id);
      if (error) throw new Error(error.message);

      if (adminId && adminName) {
        await this.logActivity(adminId, adminName, 'Deleted Lead', 'lead', id, `Deleted lead record for "${existing.name}"`);
      }
      return true;
    }

    const idx = this.data.leads.findIndex(l => l.id === id);
    if (idx === -1) return false;

    const leadName = this.data.leads[idx].name;
    this.data.leads.splice(idx, 1);

    this.data.lead_notes = this.data.lead_notes.filter(n => n.lead_id !== id);
    this.data.follow_ups = this.data.follow_ups.filter(f => f.lead_id !== id);

    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(adminId, adminName, 'Deleted Lead', 'lead', id, `Deleted lead record for "${leadName}"`);
    }
    return true;
  }

  // --- LEAD NOTES ---
  public async getLeadNotes(leadId: string): Promise<LeadNote[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('lead_notes')
        .select('*')
        .eq('lead_id', leadId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }
    return this.data.lead_notes
      .filter(n => n.lead_id === leadId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public async addLeadNote(leadId: string, noteText: string, authorName: string): Promise<LeadNote> {
    const note: LeadNote = {
      id: generateId('note'),
      lead_id: leadId,
      note: noteText,
      created_by: authorName,
      created_at: new Date().toISOString(),
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('lead_notes').insert(note).select('*').single();
      if (error) throw new Error(error.message);
      return data;
    }

    this.data.lead_notes.unshift(note);
    this.saveLocalFile();
    return note;
  }

  // --- FOLLOW UPS ---
  public async getFollowUps(): Promise<FollowUp[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('follow_ups')
        .select('*')
        .order('due_date', { ascending: true });
      if (error) throw new Error(error.message);
      return (data || []).map(mapFollowUpRow);
    }
    return [...this.data.follow_ups].sort(
      (a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    );
  }

  public async createFollowUp(item: Omit<FollowUp, 'id' | 'created_at' | 'updated_at'>): Promise<FollowUp> {
    const now = new Date().toISOString();
    const fol: FollowUp = {
      ...item,
      id: generateId('fol'),
      created_at: now,
      updated_at: now,
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('follow_ups')
        .insert({
          ...fol,
          lead_company: emptyToNull(fol.lead_company),
          notes: emptyToNull(fol.notes),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapFollowUpRow(data);
    }

    this.data.follow_ups.unshift(fol);
    this.saveLocalFile();
    return fol;
  }

  public async updateFollowUp(id: string, updates: Partial<FollowUp>): Promise<FollowUp | null> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const cleanUpdates = { ...updates } as Record<string, any>;
      delete cleanUpdates.id;
      delete cleanUpdates.created_at;
      cleanUpdates.updated_at = new Date().toISOString();

      const { data, error } = await client
        .from('follow_ups')
        .update(cleanUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapFollowUpRow(data) : null;
    }

    const idx = this.data.follow_ups.findIndex(f => f.id === id);
    if (idx === -1) return null;
    const current = this.data.follow_ups[idx];
    const updated: FollowUp = {
      ...current,
      ...updates,
      id: current.id,
      updated_at: new Date().toISOString(),
    };
    this.data.follow_ups[idx] = updated;
    this.saveLocalFile();
    return updated;
  }

  public async deleteFollowUp(id: string): Promise<boolean> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client.from('follow_ups').delete().eq('id', id).select('id');
      if (error) throw new Error(error.message);
      return Boolean(data && data.length > 0);
    }

    const idx = this.data.follow_ups.findIndex(f => f.id === id);
    if (idx === -1) return false;
    this.data.follow_ups.splice(idx, 1);
    this.saveLocalFile();
    return true;
  }

  // --- CUSTOMERS ---
  public async getCustomers(): Promise<Customer[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map(mapCustomerRow);
    }
    return [...this.data.customers];
  }

  public async createCustomer(
    cust: Omit<Customer, 'id' | 'created_at' | 'updated_at'>,
    adminId?: string,
    adminName?: string
  ): Promise<Customer> {
    const id = generateId('cust');
    const now = new Date().toISOString();
    const newCustomer: Customer = {
      ...cust,
      id,
      created_at: now,
      updated_at: now,
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('customers')
        .insert({
          ...newCustomer,
          address: emptyToNull(newCustomer.address),
          notes: emptyToNull(newCustomer.notes),
          lead_id: emptyToNull(newCustomer.lead_id),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      const created = mapCustomerRow(data);
      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Created Customer',
          'customer',
          id,
          `Added customer "${created.name}" (${created.company})`
        );
      }
      return created;
    }

    this.data.customers.unshift(newCustomer);
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Created Customer',
        'customer',
        id,
        `Added customer "${newCustomer.name}" (${newCustomer.company})`
      );
    }
    return newCustomer;
  }

  public async convertLeadToCustomer(leadId: string, adminId?: string, adminName?: string): Promise<Customer | null> {
    const lead = await this.getLeadById(leadId);
    if (!lead) return null;

    const existingCustomers = await this.getCustomers();
    const existing = existingCustomers.find(
      c => c.email.toLowerCase() === lead.email.toLowerCase() || c.phone === lead.phone
    );
    if (existing) {
      return existing;
    }

    let numericSpend = 0;
    if (lead.budget) {
      const match = lead.budget.replace(/[^0-9]/g, '');
      if (match) numericSpend = parseInt(match, 10);
    }

    const customer = await this.createCustomer(
      {
        name: lead.name,
        company: lead.company,
        phone: lead.phone,
        email: lead.email,
        address: lead.location_name ? `Associated with ${lead.location_name}` : 'Kalaburagi, Karnataka',
        notes: `Converted from won lead #${lead.id}. Campaign: ${lead.campaign_type || 'N/A'}. Budget: ${lead.budget || 'N/A'}`,
        lead_id: lead.id,
        total_spend: numericSpend,
        status: 'Active',
      },
      adminId,
      adminName
    );

    await this.updateLead(leadId, { status: 'Won' }, adminId, adminName);
    return customer;
  }

  public async updateCustomer(
    id: string,
    updates: Partial<Customer>,
    adminId?: string,
    adminName?: string
  ): Promise<Customer | null> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const cleanUpdates = { ...updates } as Record<string, any>;
      delete cleanUpdates.id;
      delete cleanUpdates.created_at;
      if ('lead_id' in cleanUpdates) cleanUpdates.lead_id = emptyToNull(cleanUpdates.lead_id);
      cleanUpdates.updated_at = new Date().toISOString();

      const { data, error } = await client
        .from('customers')
        .update(cleanUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;

      const updated = mapCustomerRow(data);
      if (adminId && adminName) {
        await this.logActivity(adminId, adminName, 'Updated Customer', 'customer', id, `Updated customer "${updated.name}"`);
      }
      return updated;
    }

    const idx = this.data.customers.findIndex(c => c.id === id);
    if (idx === -1) return null;
    const current = this.data.customers[idx];
    const updated: Customer = {
      ...current,
      ...updates,
      id: current.id,
      updated_at: new Date().toISOString(),
    };
    this.data.customers[idx] = updated;
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(adminId, adminName, 'Updated Customer', 'customer', id, `Updated customer "${updated.name}"`);
    }
    return updated;
  }

  public async deleteCustomer(id: string, adminId?: string, adminName?: string): Promise<boolean> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data: existing, error: findErr } = await client
        .from('customers')
        .select('id, name')
        .eq('id', id)
        .maybeSingle();
      if (findErr) throw new Error(findErr.message);
      if (!existing) return false;

      const { error: deleteErr } = await client.from('customers').delete().eq('id', id);
      if (deleteErr) throw new Error(deleteErr.message);

      if (adminId && adminName) {
        await this.logActivity(
          adminId,
          adminName,
          'Deleted Customer',
          'customer',
          id,
          `Deleted customer record for "${existing.name}"`
        );
      }
      return true;
    }

    const idx = this.data.customers.findIndex(c => c.id === id);
    if (idx === -1) return false;
    const custName = this.data.customers[idx].name;
    this.data.customers.splice(idx, 1);
    this.saveLocalFile();

    if (adminId && adminName) {
      await this.logActivity(
        adminId,
        adminName,
        'Deleted Customer',
        'customer',
        id,
        `Deleted customer record for "${custName}"`
      );
    }
    return true;
  }

  // --- ENQUIRIES ---
  public async getEnquiries(): Promise<Enquiry[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map(mapEnquiryRow);
    }
    return [...this.data.enquiries].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  public async createEnquiry(enquiry: Omit<Enquiry, 'id' | 'created_at'>): Promise<Enquiry> {
    const item: Enquiry = {
      ...enquiry,
      id: generateId('enq'),
      created_at: new Date().toISOString(),
    };

    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('enquiries')
        .insert({
          ...item,
          lead_id: emptyToNull(item.lead_id),
          location_id: emptyToNull(item.location_id),
          location_name: emptyToNull(item.location_name),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapEnquiryRow(data);
    }

    this.data.enquiries.unshift(item);
    this.saveLocalFile();
    return item;
  }

  // --- ACTIVITY LOGS ---
  public async getActivityLogs(limit: number = 100): Promise<ActivityLog[]> {
    if (this.supabase) {
      const client = await this.ensureSupabaseReady();
      const { data, error } = await client
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return data || [];
    }
    return this.data.activity_logs.slice(0, limit);
  }

  // --- STATS ---
  public async getDashboardStats(): Promise<DashboardStats> {
    const [locations, leads, followUps, activityLogs] = await Promise.all([
      this.getLocations(),
      this.getLeads(),
      this.getFollowUps(),
      this.getActivityLogs(8),
    ]);

    const available_count = locations.filter(l => l.availability === 'Available').length;
    const booked_count = locations.filter(l => l.availability === 'Booked').length;
    const reserved_count = locations.filter(l => l.availability === 'Reserved').length;

    const todayStr = new Date().toISOString().split('T')[0];
    const follow_ups_due = followUps.filter(f => f.status === 'Pending' && f.due_date <= todayStr).length;

    const leads_by_status: Record<LeadStatus, number> = {
      New: 0,
      Contacted: 0,
      Qualified: 0,
      'Proposal Sent': 0,
      Negotiation: 0,
      Won: 0,
      Lost: 0,
      'Follow-up Required': 0,
    };

    const leads_by_source: Record<string, number> = {};

    leads.forEach(l => {
      leads_by_status[l.status] = (leads_by_status[l.status] || 0) + 1;
      leads_by_source[l.source] = (leads_by_source[l.source] || 0) + 1;
    });

    const new_leads = leads_by_status['New'] || 0;
    const quotes_requested = leads.filter(l => l.source === 'Quote Request').length;

    return {
      locations_count: locations.length,
      available_count,
      booked_count,
      reserved_count,
      total_leads: leads.length,
      new_leads,
      follow_ups_due,
      quotes_requested,
      leads_by_status,
      leads_by_source,
      recent_leads: leads.slice(0, 6),
      recent_activities: activityLogs.slice(0, 8),
    };
  }
}

export const db = new Database();
