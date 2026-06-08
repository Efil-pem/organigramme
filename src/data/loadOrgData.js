import { supabase } from "../lib/supabase.js";

const GROUP_ROOT = {
  id: "group-root",
  name: "Groupe Pemflow",
  type: "group",
  role: "Holding industrielle",
  email: "contact@pemflow.com",
  note: "Structure centrale regroupant 8 filiales opérationnelles.",
  parentId: null,
};

export async function loadOrgData() {
  const [
    { data: subsidiariesData, error: subError },
    { data: peopleData, error: peopleError },
  ] = await Promise.all([
    supabase.from("subsidiaries").select("*").order("sort_order"),
    supabase.from("people").select("*").order("sort_order"),
  ]);

  if (subError) throw subError;
  if (peopleError) throw peopleError;

  const subsidiaries = subsidiariesData.map((s) => ({
    id: s.id,
    parentId: "group-root",
    name: s.name,
    type: "subsidiary",
    role: s.role,
    email: s.email,
    phone: s.phone || null,
    note: s.note,
  }));

  const leaders = peopleData
    .filter((p) => p.is_leader)
    .map((p) => ({
      id: p.id,
      parentId: "group-root",
      name: p.name,
      type: "person",
      role: p.role,
      email: p.email,
      phone_fixed: p.phone_fixed || null,
      phone_mobile: p.phone_mobile || null,
      note: p.note,
      portrait: p.portrait_url || null,
      subsidiaryId: null,
    }));

  const employeesBySubsidiary = {};
  for (const s of subsidiariesData) {
    employeesBySubsidiary[s.id] = peopleData
      .filter((p) => p.subsidiary_id === s.id && !p.is_leader)
      .map((p) => ({
        id: p.id,
        parentId: p.parent_id,
        name: p.name,
        type: "person",
        role: p.role,
        email: p.email,
        phone_fixed: p.phone_fixed || null,
        phone_mobile: p.phone_mobile || null,
        note: p.note,
        portrait: p.portrait_url || null,
        subsidiaryId: p.subsidiary_id,
      }));
  }

  return {
    group: GROUP_ROOT,
    leaders,
    subsidiaries,
    employeesBySubsidiary,
  };
}
