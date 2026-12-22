import { getSupabase } from "@/lib/admin/supabase";

/* ==========================================================================
   E-Service — the signed-in person's own profile.
   Tables of supabase/migrations/020_eservice_profile.sql. Until that file has
   been run, they do not exist: every read then returns nothing and `ready`
   is false, so the page shows "-" and offers no editing.
   ========================================================================== */

export interface PersonalData {
  gender: "male" | "female" | "other" | null;
  birth_date: string | null;
  national_id: string | null;
  tax_id: string | null;
  nationality: string | null;
  marital_status: MaritalStatus | null;
  phone: string | null;
  address: string | null;
  province: string | null;
  health_conditions: string | null;
  allergies: string | null;
}

export interface Employment {
  affiliation: string | null;
  employment_type: "permanent" | "probation" | "contract" | "intern" | null;
  work_location: string | null;
  work_shift: string | null;
  work_mode: "onsite" | "hybrid" | "wfh" | null;
}

export interface PositionChange {
  id: string;
  effective_date: string;
  position: string;
  note: string | null;
}

export interface Payroll {
  base_salary: number | null;
  position_allowance: number | null;
  pay_frequency: string | null;
  effective_date: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_no: string | null;
  tax_note: string | null;
  provident_fund_note: string | null;
  social_security_note: string | null;
  hospital: string | null;
}

export type MaritalStatus = "single" | "married" | "divorced" | "widowed";

export const MARITAL_LABEL: Record<MaritalStatus, string> = { single: "โสด", married: "สมรส", divorced: "หย่าร้าง", widowed: "หม้าย" };
export const GENDER_LABEL = { male: "ชาย", female: "หญิง", other: "อื่นๆ" } as const;
export const EMPLOYMENT_LABEL = { permanent: "พนักงานประจำ", probation: "ทดลองงาน", contract: "สัญญาจ้าง", intern: "นักศึกษาฝึกงาน" } as const;
export const WORK_MODE_LABEL = { onsite: "Onsite", hybrid: "Hybrid", wfh: "WFH" } as const;

export interface Profile {
  /** Migration 020 is in the database */
  ready: boolean;
  personal: PersonalData | null;
  employment: Employment | null;
  payroll: Payroll | null;
  history: PositionChange[];
  department: string | null;
  manager: string | null;
}

/** PostgREST / Postgres: this table or function is not there */
const notThere = (code?: string) => code === "PGRST205" || code === "PGRST202" || code === "42P01" || code === "42883";

export async function fetchProfile(employeeId: string, departmentId: string | null, managerId: string | null): Promise<Profile> {
  const supabase = getSupabase();
  const own = <T extends string>(table: T) => supabase.from(table).select("*").eq("employee_id", employeeId);
  const [personal, employment, payroll, history, department, manager] = await Promise.all([
    own("employee_profiles").maybeSingle(),
    own("employee_employment").maybeSingle(),
    own("employee_payroll").maybeSingle(),
    own("employee_position_history").order("effective_date", { ascending: false }).limit(50),
    departmentId ? supabase.from("departments").select("*").eq("id", departmentId).maybeSingle() : null,
    supabase.rpc("eservice_my_manager"),
  ]);

  for (const res of [personal, employment, payroll, history]) {
    if (res.error && !notThere(res.error.code)) throw res.error;
  }
  if (department?.error) throw department.error;
  if (manager.error && !notThere(manager.error.code)) throw manager.error;

  // Before 020, only HR and the manager themself can read the manager's row
  let managerName = (manager.data as string | null) ?? null;
  if (manager.error && managerId) {
    const row = await supabase.from("employees").select("full_name_th").eq("id", managerId).maybeSingle();
    managerName = (row.data as { full_name_th?: string } | null)?.full_name_th ?? null;
  }

  return {
    ready: !personal.error,
    personal: (personal.data as PersonalData | null) ?? null,
    employment: (employment.data as Employment | null) ?? null,
    payroll: (payroll.data as Payroll | null) ?? null,
    history: (history.data as PositionChange[] | null) ?? [],
    department: (department?.data as { name_th?: string } | null | undefined)?.name_th ?? null,
    manager: managerName,
  };
}

export interface ProfileForm {
  fullNameEn: string;
  maritalStatus: MaritalStatus | "";
  phone: string;
  address: string;
}

export async function updateMyProfile(form: ProfileForm): Promise<void> {
  const { error } = await getSupabase().rpc("eservice_update_my_profile", {
    p_full_name_en: form.fullNameEn,
    p_marital_status: form.maritalStatus,
    p_phone: form.phone,
    p_address: form.address,
  });
  if (error) throw error;
}
