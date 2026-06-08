import React from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

// ─── Utilitaires ─────────────────────────────────────────────────────────────

export function toSlug(value) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ─── Styles partagés ──────────────────────────────────────────────────────────

export const s = {
  pageHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  pageTitle: {
    margin: 0,
    fontSize: 22,
    fontWeight: 800,
    color: "#172033",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 14,
  },
  th: {
    padding: "10px 14px",
    textAlign: "left",
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: ".06em",
    color: "#687086",
    borderBottom: "2px solid #e8ecf0",
  },
  tr: {
    borderBottom: "1px solid #f0f2f5",
  },
  td: {
    padding: "12px 14px",
    color: "#172033",
    verticalAlign: "middle",
  },
  code: {
    fontFamily: "monospace",
    fontSize: 12,
    background: "#f0f2f5",
    padding: "2px 6px",
    borderRadius: 4,
    color: "#687086",
  },
  filterBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  filterBtn: {
    border: "1px solid rgba(23,32,51,.14)",
    borderRadius: 999,
    padding: "6px 14px",
    background: "white",
    color: "#687086",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  filterActive: {
    border: "1px solid #6377ff",
    borderRadius: 999,
    padding: "6px 14px",
    background: "#6377ff",
    color: "white",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnPrimary: {
    border: 0,
    borderRadius: 999,
    padding: "10px 20px",
    background: "#172033",
    color: "white",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnSecondary: {
    border: "1px solid rgba(23,32,51,.2)",
    borderRadius: 999,
    padding: "10px 20px",
    background: "white",
    color: "#172033",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnSmall: {
    border: 0,
    borderRadius: 999,
    padding: "6px 12px",
    background: "#f0f2f5",
    color: "#172033",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    marginLeft: 6,
  },
  btnDanger: {
    background: "#fff0f0",
    color: "#c0392b",
  },
  btnIcon: {
    border: 0,
    borderRadius: 6,
    width: 26,
    height: 26,
    background: "#f0f2f5",
    color: "#172033",
    fontSize: 13,
    cursor: "pointer",
    marginRight: 2,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: 700,
    color: "#172033",
    marginTop: 6,
  },
  hint: {
    fontWeight: 400,
    color: "#687086",
    fontSize: 12,
  },
  input: {
    border: "1px solid rgba(23,32,51,.14)",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 14,
    fontFamily: "inherit",
    outline: "none",
    background: "#f8fafc",
    width: "100%",
    boxSizing: "border-box",
  },
  textarea: {
    border: "1px solid rgba(23,32,51,.14)",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 14,
    fontFamily: "inherit",
    outline: "none",
    background: "#f8fafc",
    width: "100%",
    boxSizing: "border-box",
    resize: "vertical",
  },
  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 16,
  },
  formError: {
    margin: 0,
    padding: "10px 14px",
    borderRadius: 10,
    background: "#fff0f0",
    color: "#c0392b",
    fontSize: 13,
  },
};

// ─── Rich Text Editor ────────────────────────────────────────────────────────

const TOOLBAR_BUTTONS = [
  { action: "toggleBold",        active: "bold",        label: "G",  title: "Gras",             style: { fontWeight: 800 } },
  { action: "toggleItalic",      active: "italic",      label: "I",  title: "Italique",         style: { fontStyle: "italic" } },
  { action: "toggleBulletList",  active: "bulletList",  label: "•—", title: "Liste à puces",    style: {} },
  { action: "toggleOrderedList", active: "orderedList", label: "1—", title: "Liste numérotée",  style: {} },
];

export function RichTextEditor({ value, onChange }) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || "",
    onUpdate({ editor }) {
      const html = editor.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
  });

  if (!editor) return null;

  return (
    <div style={rteShell}>
      <div style={rteToolbar}>
        {TOOLBAR_BUTTONS.map(({ action, active, label, title, style }) => (
          <button
            key={action}
            type="button"
            title={title}
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus()[action]().run();
            }}
            style={{
              ...rteBtn,
              ...style,
              background: editor.isActive(active) ? "#e8ecf0" : "transparent",
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} style={rteContent} />
    </div>
  );
}

const rteShell = {
  border: "1px solid rgba(23,32,51,.14)",
  borderRadius: 10,
  background: "#f8fafc",
  overflow: "hidden",
};

const rteToolbar = {
  display: "flex",
  gap: 2,
  padding: "6px 8px",
  borderBottom: "1px solid rgba(23,32,51,.1)",
  background: "white",
};

const rteBtn = {
  border: 0,
  borderRadius: 6,
  width: 30,
  height: 28,
  cursor: "pointer",
  fontSize: 13,
  color: "#172033",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const rteContent = {
  padding: "10px 14px",
  minHeight: 90,
  fontSize: 14,
  fontFamily: "inherit",
  lineHeight: 1.5,
};

// ─── Modal ────────────────────────────────────────────────────────────────────

export function Modal({ title, children, onClose }) {
  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={modalCard}>
        <div style={modalHeader}>
          <h3 style={modalTitle}>{title}</h3>
          <button style={closeBtn} type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <div style={{ padding: "0 28px 28px" }}>{children}</div>
      </div>
    </div>
  );
}

const overlay = {
  position: "fixed", inset: 0, background: "rgba(23,32,51,.4)",
  display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100,
};
const modalCard = {
  background: "white", borderRadius: 20, width: "100%", maxWidth: 520,
  maxHeight: "90vh", overflowY: "auto",
  boxShadow: "0 24px 70px rgba(23,32,51,.22)",
  fontFamily: "Inter, system-ui, sans-serif",
};
const modalHeader = {
  display: "flex", justifyContent: "space-between", alignItems: "center",
  padding: "20px 28px 16px",
};
const modalTitle = { margin: 0, fontSize: 18, fontWeight: 800, color: "#172033" };
const closeBtn = {
  border: 0, borderRadius: "50%", width: 32, height: 32,
  background: "#f0f2f5", cursor: "pointer", fontSize: 20, color: "#687086",
};

// ─── Confirmation ─────────────────────────────────────────────────────────────

export function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div style={{ ...modalCard, maxWidth: 400 }}>
        <div style={{ padding: 28 }}>
          <p style={{ margin: "0 0 24px", fontSize: 15, color: "#172033", lineHeight: 1.5 }}>{message}</p>
          <div style={s.formActions}>
            <button style={s.btnSecondary} onClick={onCancel}>Annuler</button>
            <button style={{ ...s.btnPrimary, background: "#c0392b" }} onClick={onConfirm}>Supprimer</button>
          </div>
        </div>
      </div>
    </div>
  );
}
