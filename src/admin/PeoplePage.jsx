import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { s, Modal, ConfirmDialog, toSlug, RichTextEditor } from "./ui.jsx";

const EMPTY_FORM = {
  id: "", subsidiary_id: "", parent_id: "", name: "",
  role: "", email: "", phone_fixed: "", phone_mobile: "", note: "", portrait_url: "", is_leader: false, sort_order: 0,
};

export default function PeoplePage() {
  const [subsidiaries, setSubsidiaries] = useState([]);
  const [people, setPeople] = useState([]);
  const [filter, setFilter] = useState("leaders");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [idTouched, setIdTouched] = useState(false);
  const [portraitFile, setPortraitFile] = useState(null);
  const [portraitPreview, setPortraitPreview] = useState(null);
  const [removePortrait, setRemovePortrait] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  useEffect(() => { fetchAll(); }, []);

  async function fetchAll() {
    setLoading(true);
    const [{ data: subs }, { data: persons }] = await Promise.all([
      supabase.from("subsidiaries").select("id, name").order("sort_order"),
      supabase.from("people").select("*").order("sort_order"),
    ]);
    if (subs) setSubsidiaries(subs);
    if (persons) setPeople(persons);
    setLoading(false);
  }

  const filtered = filter === "leaders"
    ? people.filter((p) => p.is_leader)
    : people.filter((p) => p.subsidiary_id === filter);

  // Tri hiérarchique : racines d'abord, puis enfants imbriqués par sort_order
  function buildHierarchy(list) {
    const ids = new Set(list.map((p) => p.id));
    const result = [];

    function walk(parentId, depth) {
      list
        .filter((p) => (parentId === null ? !ids.has(p.parent_id) : p.parent_id === parentId))
        .forEach((p) => {
          result.push({ ...p, _depth: depth });
          walk(p.id, depth + 1);
        });
    }

    walk(null, 0);
    return result;
  }

  const hierarchicalFiltered = buildHierarchy(filtered);

  const colleaguesForParent = filter !== "leaders"
    ? people.filter((p) => p.subsidiary_id === filter && !p.is_leader)
    : [];

  function openAdd() {
    const base = filter === "leaders"
      ? { ...EMPTY_FORM, is_leader: true, sort_order: filtered.length }
      : { ...EMPTY_FORM, subsidiary_id: filter, sort_order: filtered.length };
    setModal({ mode: "add", data: base });
    setError(null);
    setIdTouched(false);
    setPortraitFile(null);
    setPortraitPreview(null);
    setRemovePortrait(false);
    setUploadError(null);
  }

  function openEdit(row) {
    setModal({ mode: "edit", data: { ...row, parent_id: row.parent_id || "", portrait_url: row.portrait_url || "", phone_fixed: row.phone_fixed || "", phone_mobile: row.phone_mobile || "" } });
    setError(null);
    setIdTouched(false);
    setPortraitFile(null);
    setPortraitPreview(row.portrait_url || null);
    setRemovePortrait(false);
    setUploadError(null);
  }

  function handleRemovePortrait() {
    setPortraitFile(null);
    setPortraitPreview(null);
    setRemovePortrait(true);
    setUploadError(null);
  }

  function handlePortraitChange(file) {
    setUploadError(null);

    if (!file) {
      setPortraitFile(null);
      return;
    }

    const maxSize = 500 * 1024; // 500 Ko
    if (file.size > maxSize) {
      setUploadError("Image trop lourde (500 Ko maximum).");
      return;
    }

    setRemovePortrait(false);
    setPortraitFile(file);
    setPortraitPreview(URL.createObjectURL(file));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { id, _depth, ...fields } = modal.data;
    let portraitUrl = removePortrait ? null : (fields.portrait_url || null);

    if (portraitFile) {
      const ext = portraitFile.name.split(".").pop();
      const path = `${id}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("portraits")
        .upload(path, portraitFile, { upsert: true });

      if (uploadErr) {
        setError(`Erreur upload photo : ${uploadErr.message}`);
        setSaving(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage.from("portraits").getPublicUrl(path);
      portraitUrl = publicUrlData.publicUrl;
    }

    const payload = {
      ...fields,
      parent_id: fields.parent_id || null,
      portrait_url: portraitUrl,
      subsidiary_id: fields.subsidiary_id || null,
    };

    let result;
    if (modal.mode === "add") {
      result = await supabase.from("people").insert({ id, ...payload });
    } else {
      result = await supabase.from("people").update(payload).eq("id", id);
    }

    if (result.error) {
      setError(result.error.message);
    } else {
      setModal(null);
      await fetchAll();
    }
    setSaving(false);
  }

  async function handleDelete() {
    const { error } = await supabase.from("people").delete().eq("id", confirm.id);
    if (!error) { setConfirm(null); await fetchAll(); }
  }

  async function handleMove(row, direction) {
    // Déplacement uniquement parmi les frères (même parent_id)
    const siblings = filtered.filter((p) => p.parent_id === row.parent_id);
    const index = siblings.findIndex((p) => p.id === row.id);
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= siblings.length) return;

    const a = siblings[index];
    const b = siblings[swapIndex];

    await Promise.all([
      supabase.from("people").update({ sort_order: b.sort_order }).eq("id", a.id),
      supabase.from("people").update({ sort_order: a.sort_order }).eq("id", b.id),
    ]);

    await fetchAll();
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
        <h2 style={s.pageTitle}>Personnes</h2>
        <button style={s.btnPrimary} onClick={openAdd}>+ Ajouter</button>
      </div>

      <div style={s.filterBar}>
        <button
          style={filter === "leaders" ? s.filterActive : s.filterBtn}
          onClick={() => setFilter("leaders")}
        >
          Dirigeants groupe
        </button>
        {subsidiaries.map((sub) => (
          <button
            key={sub.id}
            style={filter === sub.id ? s.filterActive : s.filterBtn}
            onClick={() => setFilter(sub.id)}
          >
            {sub.name}
          </button>
        ))}
      </div>

      <table style={s.table}>
        <thead>
          <tr>
            <th style={{ ...s.th, width: 72 }}>Ordre</th>
            <th style={s.th}>Nom</th>
            <th style={s.th}>Rôle</th>
            <th style={s.th}>Email</th>
            <th style={s.th}></th>
          </tr>
        </thead>
        <tbody>
          {hierarchicalFiltered.map((row) => {
            const siblings = filtered.filter((p) => p.parent_id === row.parent_id);
            const siblingIndex = siblings.findIndex((p) => p.id === row.id);
            return (
              <tr key={row.id} style={s.tr}>
                <td style={{ ...s.td, whiteSpace: "nowrap" }}>
                  <button
                    style={s.btnIcon}
                    onClick={() => handleMove(row, -1)}
                    disabled={siblingIndex === 0}
                    title="Monter"
                  >↑</button>
                  <button
                    style={s.btnIcon}
                    onClick={() => handleMove(row, 1)}
                    disabled={siblingIndex === siblings.length - 1}
                    title="Descendre"
                  >↓</button>
                </td>
                <td style={{ ...s.td, fontWeight: row._depth === 0 ? 800 : 700, paddingLeft: 14 + row._depth * 20 }}>
                  {row._depth > 0 && (
                    <span style={{ color: "#bcc7d6", marginRight: 6, fontWeight: 400 }}>
                      {"—".repeat(row._depth)}
                    </span>
                  )}
                  {row.name}
                </td>
                <td style={s.td}>{row.role}</td>
                <td style={s.td}>{row.email}</td>
                <td style={{ ...s.td, textAlign: "right" }}>
                  <button style={s.btnSmall} onClick={() => openEdit(row)}>Modifier</button>
                  <button style={{ ...s.btnSmall, ...s.btnDanger }} onClick={() => setConfirm({ id: row.id, name: row.name })}>Supprimer</button>
                </td>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr><td colSpan={5} style={{ ...s.td, color: "#687086", textAlign: "center", padding: 32 }}>Aucune personne dans cette sélection.</td></tr>
          )}
        </tbody>
      </table>

      {modal && (
        <Modal title={modal.mode === "add" ? "Nouvelle personne" : "Modifier la personne"} onClose={() => setModal(null)}>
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

            <label style={s.label}>Rôle / Poste</label>
            <input style={s.input} value={modal.data.role} onChange={(e) => update("role", e.target.value)} />

            <label style={s.label}>Email</label>
            <input style={s.input} type="email" value={modal.data.email} onChange={(e) => update("email", e.target.value)} />

            <label style={s.label}>Téléphone fixe</label>
            <input style={s.input} type="tel" value={modal.data.phone_fixed} onChange={(e) => update("phone_fixed", e.target.value)} placeholder="ex : +33 1 23 45 67 89" />

            <label style={s.label}>Téléphone portable</label>
            <input style={s.input} type="tel" value={modal.data.phone_mobile} onChange={(e) => update("phone_mobile", e.target.value)} placeholder="ex : +33 6 12 34 56 78" />

            <label style={s.label}>Note</label>
            <RichTextEditor value={modal.data.note} onChange={(val) => update("note", val)} />

            {!modal.data.is_leader && (
              <>
                <label style={s.label}>Responsable direct</label>
                <select style={s.input} value={modal.data.parent_id} onChange={(e) => update("parent_id", e.target.value)}>
                  <option value="">— Aucun (directeur de filiale) —</option>
                  {colleaguesForParent
                    .filter((p) => p.id !== modal.data.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>{p.name} — {p.role}</option>
                    ))}
                </select>
              </>
            )}

            <label style={s.label}>Photo de profil <span style={s.hint}>(optionnel, 500 Ko max)</span></label>
            {portraitPreview && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <img src={portraitPreview} alt="" style={{ width: 72, height: 72, borderRadius: 12, objectFit: "cover" }} />
                <button type="button" style={{ ...s.btnSmall, ...s.btnDanger }} onClick={handleRemovePortrait}>
                  Supprimer la photo
                </button>
              </div>
            )}
            <input
              style={s.input}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handlePortraitChange(e.target.files?.[0] || null)}
            />
            {uploadError && <p style={{ ...s.formError, marginTop: 6 }}>{uploadError}</p>}

            <div style={s.formActions}>
              <button type="button" style={s.btnSecondary} onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" style={s.btnPrimary} disabled={saving || !!uploadError}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
            </div>
          </form>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          message={`Supprimer "${confirm.name}" ?`}
          onConfirm={handleDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
