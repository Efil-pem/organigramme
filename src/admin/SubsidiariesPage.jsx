import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { s, Modal, ConfirmDialog, toSlug, RichTextEditor } from "./ui.jsx";

const EMPTY_FORM = { id: "", name: "", role: "", email: "", phone: "", note: "", sort_order: 0 };

export default function SubsidiariesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | { mode: "add"|"edit", data: {} }
  const [confirm, setConfirm] = useState(null); // null | { id, name }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [idTouched, setIdTouched] = useState(false);

  useEffect(() => { fetch(); }, []);

  async function fetch() {
    setLoading(true);
    const { data, error } = await supabase.from("subsidiaries").select("*").order("sort_order");
    if (!error) setRows(data);
    setLoading(false);
  }

  function openAdd() {
    setModal({ mode: "add", data: { ...EMPTY_FORM, sort_order: rows.length + 1 } });
    setError(null);
    setIdTouched(false);
  }

  function openEdit(row) {
    setModal({ mode: "edit", data: { ...row } });
    setError(null);
    setIdTouched(false);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { id, ...fields } = modal.data;

    let result;
    if (modal.mode === "add") {
      result = await supabase.from("subsidiaries").insert({ id, ...fields });
    } else {
      result = await supabase.from("subsidiaries").update(fields).eq("id", id);
    }

    if (result.error) {
      setError(result.error.message);
    } else {
      setModal(null);
      await fetch();
    }
    setSaving(false);
  }

  async function handleDelete() {
    const { error } = await supabase.from("subsidiaries").delete().eq("id", confirm.id);
    if (!error) { setConfirm(null); await fetch(); }
  }

  function update(field, value) {
    setModal((m) => {
      const next = { ...m.data, [field]: value };
      if (field === "name" && m.mode === "add" && !idTouched) {
        next.id = toSlug(value);
      }
      return { ...m, data: next };
    });
  }

  function handleIdChange(value) {
    setIdTouched(true);
    update("id", value);
  }

  if (loading) return <p style={{ padding: 24, color: "#687086" }}>Chargement…</p>;

  return (
    <div>
      <div style={s.pageHeader}>
        <h2 style={s.pageTitle}>Filiales</h2>
        <button style={s.btnPrimary} onClick={openAdd}>+ Ajouter</button>
      </div>

      <table style={s.table}>
        <thead>
          <tr>
            <th style={s.th}>ID</th>
            <th style={s.th}>Nom</th>
            <th style={s.th}>Rôle / Activité</th>
            <th style={s.th}>Email</th>
            <th style={s.th}>Ordre</th>
            <th style={s.th}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} style={s.tr}>
              <td style={s.td}><code style={s.code}>{row.id}</code></td>
              <td style={{ ...s.td, fontWeight: 700 }}>{row.name}</td>
              <td style={s.td}>{row.role}</td>
              <td style={s.td}>{row.email}</td>
              <td style={{ ...s.td, textAlign: "center" }}>{row.sort_order}</td>
              <td style={{ ...s.td, textAlign: "right" }}>
                <button style={s.btnSmall} onClick={() => openEdit(row)}>Modifier</button>
                <button style={{ ...s.btnSmall, ...s.btnDanger }} onClick={() => setConfirm({ id: row.id, name: row.name })}>Supprimer</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {modal && (
        <Modal title={modal.mode === "add" ? "Nouvelle filiale" : "Modifier la filiale"} onClose={() => setModal(null)}>
          <form onSubmit={handleSave} style={s.form}>
            {error && <p style={s.formError}>{error}</p>}

            <label style={s.label}>
              ID{" "}
              <span style={s.hint}>
                {modal.mode === "edit"
                  ? "(ne peut pas être modifié après création)"
                  : idTouched ? "(modifié manuellement)" : "(généré depuis le nom)"}
              </span>
            </label>
            <input
              style={s.input}
              value={modal.data.id}
              onChange={(e) => handleIdChange(e.target.value)}
              required
              disabled={modal.mode === "edit"}
              placeholder="généré depuis le nom…"
            />

            <label style={s.label}>Nom</label>
            <input style={s.input} value={modal.data.name} onChange={(e) => update("name", e.target.value)} required />

            <label style={s.label}>Activité</label>
            <input style={s.input} value={modal.data.role} onChange={(e) => update("role", e.target.value)} />

            <label style={s.label}>Email</label>
            <input style={s.input} type="email" value={modal.data.email} onChange={(e) => update("email", e.target.value)} />

            <label style={s.label}>Téléphone</label>
            <input style={s.input} type="tel" value={modal.data.phone} onChange={(e) => update("phone", e.target.value)} placeholder="ex : +33 1 23 45 67 89" />

            <label style={s.label}>Note</label>
            <RichTextEditor value={modal.data.note} onChange={(val) => update("note", val)} />

            <label style={s.label}>Ordre d'affichage</label>
            <input style={s.input} type="number" value={modal.data.sort_order} onChange={(e) => update("sort_order", Number(e.target.value))} />

            <div style={s.formActions}>
              <button type="button" style={s.btnSecondary} onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" style={s.btnPrimary} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Supprimer la filiale "${confirm.name}" et tous ses employés ?`}
          onConfirm={handleDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
