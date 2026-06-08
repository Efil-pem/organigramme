import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OrgChart } from "d3-org-chart";
import * as d3 from "d3";
import { loadOrgData } from "./data/loadOrgData.js";

function makePortrait(id) {
  return `https://thispersondoesnotexist.com/?pers=${encodeURIComponent(id)}`;
}

function normalizeChartDatum(value) {
  if (!value) return null;
  if (value.data && typeof value.data === "object") return value.data;
  if (value.id && value.name) return value;
  return null;
}

function getGroupNodes(orgData) {
  return [orgData.group, ...orgData.leaders, ...orgData.subsidiaries];
}

function getAllPeopleForSearch(orgData) {
  const leaders = orgData.leaders.map((person) => ({
    ...person,
    subsidiaryId: null,
    subsidiaryName: "Groupe",
    portrait: person.portrait || makePortrait(person.id),
  }));

  const employees = Object.entries(orgData.employeesBySubsidiary).flatMap(([subsidiaryId, persons]) => {
    const subsidiary = orgData.subsidiaries.find((item) => item.id === subsidiaryId);
    return persons.map((person) => ({
      ...person,
      subsidiaryName: subsidiary?.name || subsidiaryId,
    }));
  });

  return [...leaders, ...employees];
}

function normalizeSearch(value) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getSearchText(person) {
  return normalizeSearch([person.name, person.role, person.email, person.note, person.subsidiaryName].filter(Boolean).join(" "));
}

function employeesToNodes(orgData, subsidiaryId) {
  const subsidiary = orgData.subsidiaries.find((item) => item.id === subsidiaryId);
  const persons = orgData.employeesBySubsidiary[subsidiaryId];

  if (!subsidiary) throw new Error(`Filiale introuvable : ${subsidiaryId}`);
  if (!Array.isArray(persons)) throw new Error(`Aucune donnée employé pour la filiale : ${subsidiaryId}`);

  const root = {
    ...subsidiary,
    parentId: null,
    role: `${subsidiary.role}`,
  };

  const employees = persons.map((person) => ({
    ...person,
    parentId: person.parentId || subsidiaryId,
  }));

  return [root, ...employees];
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function nodeHtml(d) {
  const item = normalizeChartDatum(d);

  if (!item) {
    return `<div class="node-card"><div class="node-name">Noeud invalide</div></div>`;
  }

  const isGroup = item.type === "group";
  const isSubsidiary = item.type === "subsidiary";

  return `
    <div class="node-card ${isGroup ? "node-group" : ""} ${isSubsidiary ? "node-subsidiary" : ""}" data-node-id="${escapeHtml(item.id)}">
      <div class="node-name">${escapeHtml(item.name)}</div>
      <div class="node-role">${escapeHtml(item.role || "")}</div>
      ${item.email ? `<div class="node-email">${escapeHtml(item.email)}</div>` : ""}
      ${isSubsidiary ? `<button class="node-button" type="button" data-node-id="${escapeHtml(item.id)}">Ouvrir la filiale</button>` : ""}
    </div>
  `;
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function escapeSvgText(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function wrapSvgLines(value = "", maxChars = 34, maxLines = 2) {
  const words = String(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;

    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  });

  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const reduced = lines.slice(0, maxLines);
    reduced[maxLines - 1] = `${reduced[maxLines - 1].replace(/\.*$/, "")}…`;
    return reduced;
  }

  return lines;
}

function svgTextBlock(lines, x, y, options = {}) {
  const {
    className = "",
    fontSize = 12,
    fontWeight = 400,
    fill = "#172033",
    lineHeight = 15,
  } = options;

  const tspans = lines.map((line, index) => (
    `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeSvgText(line)}</tspan>`
  )).join("");

  return `<text class="${className}" x="${x}" y="${y}" font-family="Inter, Arial, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}">${tspans}</text>`;
}

function createVectorExportSvg(nodes, title) {
  const root = d3.stratify()
    .id((d) => d.id)
    .parentId((d) => d.parentId || null)(nodes);

  const cardWidth = 280;
  const cardHeight = 132;
  const horizontalGap = 360;
  const verticalGap = 210;
  const padding = 80;

  const layout = d3.tree().nodeSize([horizontalGap, verticalGap]);
  layout(root);

  const allNodes = root.descendants();
  const links = root.links();

  const minX = Math.min(...allNodes.map((node) => node.x - cardWidth / 2));
  const maxX = Math.max(...allNodes.map((node) => node.x + cardWidth / 2));
  const minY = Math.min(...allNodes.map((node) => node.y - cardHeight / 2));
  const maxY = Math.max(...allNodes.map((node) => node.y + cardHeight / 2));

  const width = Math.ceil(maxX - minX + padding * 2);
  const height = Math.ceil(maxY - minY + padding * 2 + 56);
  const offsetX = -minX + padding;
  const offsetY = -minY + padding + 56;

  const linkMarkup = links.map(({ source, target }) => {
    const sx = source.x + offsetX;
    const sy = source.y + offsetY + cardHeight / 2;
    const tx = target.x + offsetX;
    const ty = target.y + offsetY - cardHeight / 2;
    const midY = (sy + ty) / 2;

    return `<path d="M ${sx} ${sy} C ${sx} ${midY}, ${tx} ${midY}, ${tx} ${ty}" fill="none" stroke="#d6bcbc" stroke-width="2"/>`;
  }).join("\n");

  const nodeMarkup = allNodes.map((node) => {
    const item = node.data;
    const x = node.x + offsetX - cardWidth / 2;
    const y = node.y + offsetY - cardHeight / 2;
    const isGroup = item.type === "group";
    const isSubsidiary = item.type === "subsidiary";

    const fill = isGroup ? "#172033" : "#ffffff";
    const textFill = isGroup ? "#ffffff" : "#172033";
    const mutedFill = isGroup ? "rgba(255,255,255,.78)" : "#5f6878";
    const stroke = isGroup ? "#172033" : isSubsidiary ? "#6377ff" : "#8b98aa";
    const strokeWidth = isGroup || isSubsidiary ? 3 : 2;

    const nameLines = wrapSvgLines(item.name, 28, 2);
    const roleLines = wrapSvgLines(item.role || "", 32, 2);
    const emailLines = item.email ? wrapSvgLines(item.email, 34, 1) : [];
    const noteLines = item.note ? wrapSvgLines(item.note, 36, 2) : [];

    let currentY = y + 30;
    const parts = [];

    parts.push(`<rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="18" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`);

    parts.push(svgTextBlock(nameLines, x + 18, currentY, {
      fontSize: 16,
      fontWeight: 800,
      fill: textFill,
      lineHeight: 18,
    }));
    currentY += nameLines.length * 18 + 8;

    if (roleLines.length) {
      parts.push(svgTextBlock(roleLines, x + 18, currentY, {
        fontSize: 12,
        fontWeight: 650,
        fill: mutedFill,
        lineHeight: 15,
      }));
      currentY += roleLines.length * 15 + 7;
    }

    if (emailLines.length) {
      parts.push(svgTextBlock(emailLines, x + 18, currentY, {
        fontSize: 11,
        fontWeight: 600,
        fill: isGroup ? "#bff4df" : "#0f8f69",
        lineHeight: 14,
      }));
      currentY += emailLines.length * 14 + 6;
    }

    if (noteLines.length) {
      parts.push(svgTextBlock(noteLines, x + 18, currentY, {
        fontSize: 11,
        fontWeight: 400,
        fill: mutedFill,
        lineHeight: 14,
      }));
    }

    return `<g class="export-node export-node-${escapeSvgText(item.type)}">${parts.join("\n")}</g>`;
  }).join("\n");

  const source = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>
  <text x="${padding}" y="36" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="800" fill="#172033">${escapeSvgText(title)}</text>
  <g class="export-links">
    ${linkMarkup}
  </g>
  <g class="export-nodes">
    ${nodeMarkup}
  </g>
</svg>`;

  return { source, width, height };
}

function svgSourceToElement(source) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(source, "image/svg+xml");
  const error = doc.querySelector("parsererror");

  if (error) {
    throw new Error("SVG invalide.");
  }

  return doc.documentElement;
}

async function downloadPdfFromSvg(source, width, height, filename) {
  const { jsPDF } = await import("jspdf");
  const { svg2pdf } = await import("svg2pdf.js");

  const orientation = width >= height ? "landscape" : "portrait";
  const doc = new jsPDF({
    orientation,
    unit: "pt",
    format: [width, height],
  });

  const svgElement = svgSourceToElement(source);
  await svg2pdf(svgElement, doc, {
    x: 0,
    y: 0,
    width,
    height,
  });

  doc.save(filename);
}

function EmployeePanel({ selected, onClose }) {
  const isVisible = !!selected;
  const isPerson = selected?.type === "person";
  const isSubsidiary = selected?.type === "subsidiary";

  const hasContact = selected?.email || selected?.phone || selected?.phone_fixed || selected?.phone_mobile;

  return (
    <>
      <div
        className={isVisible ? "sidebar-overlay sidebar-overlay--visible" : "sidebar-overlay"}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={isVisible ? "detail-panel detail-panel--open" : "detail-panel"} aria-hidden={!isVisible}>

        <div className={`panel-header ${isSubsidiary ? "panel-header--subsidiary" : ""}`}>
          {isPerson && (
            <img
              className="panel-portrait"
              src={selected.portrait || makePortrait(selected.id)}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <div className="panel-header-text">
            <h2 className={`panel-name${isSubsidiary ? " company" : ""}`}>{selected?.name}</h2>
            <p className="panel-role">{selected?.role}</p>
          </div>
          <button className="close-button" type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        <div className="panel-body">
          {hasContact && (
            <section className="panel-section">
              <h3 className="panel-section-title">Contact</h3>
              {selected.email && (
                <a href={`mailto:${selected.email}`} className="panel-email">{selected.email}</a>
              )}
              {selected.phone && (
                <p className="panel-phone"><span>Standard :</span> {selected.phone}</p>
              )}
              {selected.phone_fixed && (
                <p className="panel-phone"><span>Tél fixe :</span> {selected.phone_fixed}</p>
              )}
              {selected.phone_mobile && (
                <p className="panel-phone"><span>Tél port. :</span> {selected.phone_mobile}</p>
              )}
            </section>
          )}

          {selected?.note && (
            <section className="panel-section">
              <h3 className="panel-section-title">Note</h3>
              <div className="panel-note" dangerouslySetInnerHTML={{ __html: selected.note }} />
            </section>
          )}
        </div>

      </aside>
    </>
  );
}

function OrgChartView({ data, onNodeClick, chartApiRef, activeNodeId }) {
  const chartRef = useRef(null);
  const containerRef = useRef(null);

  const nodeById = useMemo(() => new Map(data.map((node) => [node.id, node])), [data]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    if (!chartRef.current) {
      chartRef.current = new OrgChart();
    }

    if (chartApiRef) {
      chartApiRef.current = {
        getChart: () => chartRef.current,
        getContainer: () => container,
      };
    }

    chartRef.current
      .container(container)
      .data(data)
      .nodeWidth(() => 260)
      .nodeHeight((d) => {
        const node = normalizeChartDatum(d);
        return node?.type === "person" ? 155 : 175;
      })
      .childrenMargin(() => 55)
      .compactMarginBetween(() => 40)
      .compactMarginPair(() => 48)
      .neighbourMargin(() => 34)
      .buttonContent(({ node }) => {
        const childCount = node?.children?.length || node?._children?.length || 0;
        if (!childCount) return "";

        return `
          <div class="chart-toggle-button">
            ${node.children ? "−" : "+"} ${childCount}
          </div>
        `;
      })
      .nodeContent((d) => nodeHtml(d))
      .onNodeClick((d) => {
        const node = normalizeChartDatum(d);
        if (!node) return;
        onNodeClick(node);
      })
      .render();

    chartRef.current.expandAll().fit();
    //chartRef.current.fit(); ==> Version repliée
    //chartRef.current.initialZoom(0.7).expandAll(); ==> Version zoomée

    function handleDelegatedClick(event) {
      const button = event.target.closest?.(".node-button");
      if (!button || !container.contains(button)) return;

      event.preventDefault();
      event.stopPropagation();

      const nodeId = button.getAttribute("data-node-id");
      const node = nodeId ? nodeById.get(nodeId) : null;

      if (node) onNodeClick(node);
    }

    container.addEventListener("click", handleDelegatedClick);

    return () => {
      container.removeEventListener("click", handleDelegatedClick);
    };
  }, [data, nodeById, onNodeClick, chartApiRef]);

  useEffect(() => {
    if (!activeNodeId || !chartRef.current) return undefined;

    const timeoutId = window.setTimeout(() => {
      try {
        if (typeof chartRef.current?.setCentered === "function") {
          chartRef.current.setCentered(activeNodeId).render();
        }
      } catch (error) {
        console.warn("Impossible de centrer le noeud recherché", error);
      }
    }, 120);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [activeNodeId]);

  return <div className="chart-container" ref={containerRef} />;
}

export default function App() {
  const chartApiRef = useRef(null);
  const [orgData, setOrgData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [view, setView] = useState({ type: "group", subsidiaryId: null });
  const [selected, setSelected] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeNodeId, setActiveNodeId] = useState(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    loadOrgData()
      .then(setOrgData)
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, []);

  const chartData = useMemo(() => {
    if (!orgData) return [];
    if (view.type === "subsidiary") return employeesToNodes(orgData, view.subsidiaryId);
    return getGroupNodes(orgData);
  }, [view, orgData]);

  const currentSubsidiary = orgData?.subsidiaries.find((item) => item.id === view.subsidiaryId);
  const allPeople = useMemo(() => orgData ? getAllPeopleForSearch(orgData) : [], [orgData]);

  const searchResults = useMemo(() => {
    const query = normalizeSearch(searchQuery);
    if (query.length < 2) return [];
    return allPeople.filter((person) => getSearchText(person).includes(query)).slice(0, 12);
  }, [allPeople, searchQuery]);

  const handleNodeClick = useCallback((rawNode) => {
    const node = normalizeChartDatum(rawNode);
    if (!node) return;

    if (node.type === "subsidiary" && view.type === "group") {
      setView({ type: "subsidiary", subsidiaryId: node.id });
      setSelected(null);
      setActiveNodeId(null);
      return;
    }

    setSelected(node);
    setActiveNodeId(node.id);
  }, [view.type]);

  function handleSearchResultClick(person) {
    setSelected(person);
    setActiveNodeId(person.id);
    setSearchQuery("");

    if (person.subsidiaryId) {
      setView({ type: "subsidiary", subsidiaryId: person.subsidiaryId });
    } else {
      setView({ type: "group", subsidiaryId: null });
    }
  }

  function getExportPayload() {
    const title = view.type === "group" ? "Groupe Atlas Industries" : currentSubsidiary?.name || "Organigramme";
    return createVectorExportSvg(chartData, title);
  }

  function getExportBaseName() {
    return view.type === "group" ? "organigramme-groupe" : `organigramme-${view.subsidiaryId}`;
  }

  function handleDownloadSvg() {
    setDownloadOpen(false);

    try {
      const { source } = getExportPayload();
      downloadFile(`${getExportBaseName()}.svg`, source, "image/svg+xml;charset=utf-8");
    } catch (error) {
      console.error(error);
      alert(`Erreur export SVG : ${error.message}`);
    }
  }

  function handleDownloadPng() {
    setDownloadOpen(false);

    try {
      const { source, width, height } = getExportPayload();
      const svgUrl = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
      const image = new Image();

      image.onload = () => {
        const scale = 2;
        const canvas = document.createElement("canvas");

        canvas.width = width * scale;
        canvas.height = height * scale;

        const context = canvas.getContext("2d");
        if (!context) {
          URL.revokeObjectURL(svgUrl);
          alert("Contexte canvas indisponible.");
          return;
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        URL.revokeObjectURL(svgUrl);

        canvas.toBlob((blob) => {
          if (!blob) {
            alert("Impossible de générer le PNG.");
            return;
          }

          const pngUrl = URL.createObjectURL(blob);
          const link = document.createElement("a");

          link.href = pngUrl;
          link.download = `${getExportBaseName()}.png`;

          document.body.appendChild(link);
          link.click();
          link.remove();

          URL.revokeObjectURL(pngUrl);
        }, "image/png");
      };

      image.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        alert("Export PNG impossible. Essaie SVG ou PDF.");
      };

      image.src = svgUrl;
    } catch (error) {
      console.error(error);
      alert(`Erreur export PNG : ${error.message}`);
    }
  }

  async function handleDownloadPdf() {
    setDownloadOpen(false);

    try {
      const { source, width, height } = getExportPayload();
      await downloadPdfFromSvg(source, width, height, `${getExportBaseName()}.pdf`);
    } catch (error) {
      console.error(error);
      alert(`Erreur export PDF : ${error.message}`);
    }
  }

  if (loading) return (
    <main className="app-shell">
      <style>{styles}</style>
      <div className="app-loading">Chargement de l'organigramme…</div>
    </main>
  );

  if (loadError) return (
    <main className="app-shell">
      <style>{styles}</style>
      <div className="app-loading">Erreur de chargement : {loadError.message}</div>
    </main>
  );

  return (
    <main className="app-shell">
      <style>{styles}</style>

      <header className="app-header">
        <div>
          <p className="eyebrow">Organigramme</p>
          <h1>{view.type === "group" ? "Groupe Pemflow" : currentSubsidiary?.name}</h1>
          {view.type === "subsidiary" && (
            <button
              type="button"
              className="back-button"
              onClick={() => {
                setView({ type: "group", subsidiaryId: null });
                setSelected(null);
                setActiveNodeId(null);
              }}
            >
              ← Retour au groupe
            </button>
          )}
        </div>

        <div className="header-actions">
          <div className="download-menu">
            <button
              type="button"
              className="download-main-button"
              onClick={() => setDownloadOpen((isOpen) => !isOpen)}
              aria-haspopup="menu"
              aria-expanded={downloadOpen}
            >
              Télécharger
              <span aria-hidden="true">▾</span>
            </button>

            {downloadOpen && (
              <div className="download-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={handleDownloadSvg}>SVG vectoriel</button>
                <button type="button" role="menuitem" onClick={handleDownloadPng}>PNG</button>
                <button type="button" role="menuitem" onClick={handleDownloadPdf}>PDF</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="toolbar">
        <div className="search-box">
          <label htmlFor="org-search">Rechercher une personne</label>
          <input
            id="org-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Nom, poste, email, filiale…"
          />

          {searchResults.length > 0 && (
            <div className="search-results">
              {searchResults.map((person) => (
                <button
                  type="button"
                  key={`${person.subsidiaryId || "group"}-${person.id}`}
                  onClick={() => handleSearchResultClick(person)}
                >
                  <strong>{person.name}</strong>
                  <span>{person.role}</span>
                  <small>{person.subsidiaryName}</small>
                </button>
              ))}
            </div>
          )}

          {normalizeSearch(searchQuery).length >= 2 && searchResults.length === 0 && (
            <div className="search-empty">Aucun résultat.</div>
          )}
        </div>
      </section>

      <div className={fullscreen ? "chart-wrapper chart-wrapper--fullscreen" : "chart-wrapper"}>
        <button
          type="button"
          className="fullscreen-button"
          onClick={() => setFullscreen((v) => !v)}
          aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
        >
          {fullscreen
            ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 2H2v4M10 2h4v4M6 14H2v-4M10 14h4v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          }
          <span>{fullscreen ? "Réduire" : "Plein écran"}</span>
        </button>

        <OrgChartView
          data={chartData}
          onNodeClick={handleNodeClick}
          chartApiRef={chartApiRef}
          activeNodeId={activeNodeId}
        />
      </div>

      <EmployeePanel selected={selected} onClose={() => setSelected(null)} />
    </main>
  );
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap');
  .app-loading { display: flex; align-items: center; justify-content: center; height: 100vh; font-size: 18px; color: #687086; }

  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Poppins', Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f4f6f8; color: #172033; }

  .app-shell { min-height: 100vh; padding: 24px; }

  .app-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    padding: 24px;
    margin-bottom: 16px;
    border-radius: 24px;
    background: white;
    box-shadow: 0 16px 45px rgba(23, 32, 51, 0.08);
  }

  .app-header h1 { margin: 4px 0 0; font-size: 32px; line-height: 1.1; }
  .eyebrow { margin: 0; text-transform: uppercase; letter-spacing: .12em; font-size: 12px; font-weight: 700; color: #6377ff; }

  .back-button {
    margin-top: 10px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    border-radius: 999px;
    padding: 7px 14px;
    background: #f0f2f5;
    color: #172033;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
  .back-button:hover { background: #e4e8ed; }

  .header-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; align-items: flex-start; }

  .header-actions button,
  .node-button {
    border: 0;
    border-radius: 999px;
    padding: 10px 14px;
    background: #172033;
    color: white;
    cursor: pointer;
    font-weight: 700;
  }

  .download-menu { position: relative; }
  .download-main-button { display: inline-flex; align-items: center; gap: 8px; }

  .download-dropdown {
    position: absolute;
    z-index: 30;
    top: calc(100% + 8px);
    right: 0;
    min-width: 150px;
    padding: 6px;
    border-radius: 14px;
    background: white;
    box-shadow: 0 18px 45px rgba(23, 32, 51, 0.18);
  }

  .download-dropdown button {
    width: 100%;
    display: block;
    padding: 10px 12px;
    border-radius: 10px;
    background: white;
    color: #172033;
    text-align: left;
  }

  .download-dropdown button:hover { background: #f4f6f8; }

  .toolbar {
    margin-bottom: 16px;
    padding: 18px;
    border-radius: 20px;
    background: white;
    box-shadow: 0 12px 30px rgba(23, 32, 51, 0.06);
  }

  .search-box { position: relative; max-width: 560px; }
  .search-box label { display: block; margin-bottom: 8px; font-weight: 800; color: #172033; }
  .search-box input {
    width: 100%;
    border: 1px solid rgba(23, 32, 51, 0.14);
    border-radius: 999px;
    padding: 13px 16px;
    font: inherit;
    outline: none;
    background: #f8fafc;
  }
  .search-box input:focus { border-color: #6377ff; background: white; box-shadow: 0 0 0 4px rgba(99, 119, 255, 0.12); }

  .search-results,
  .search-empty {
    position: absolute;
    z-index: 20;
    top: calc(100% + 8px);
    left: 0;
    right: 0;
    border-radius: 18px;
    background: white;
    box-shadow: 0 18px 50px rgba(23, 32, 51, 0.18);
    overflow: hidden;
  }

  .search-results button {
    display: grid;
    grid-template-columns: 1fr;
    gap: 3px;
    width: 100%;
    padding: 12px 14px;
    border: 0;
    border-bottom: 1px solid rgba(23, 32, 51, 0.08);
    background: white;
    text-align: left;
    cursor: pointer;
  }

  .search-results button:hover { background: #f4f6f8; }
  .search-results strong { color: #172033; }
  .search-results span { color: #687086; font-size: 13px; }
  .search-results small { color: #6377ff; font-weight: 800; }
  .search-empty { padding: 14px; color: #687086; }

  .chart-wrapper {
    position: relative;
  }

  .chart-wrapper--fullscreen {
    position: fixed;
    inset: 0;
    z-index: 50;
    padding: 0;
    background: white;
  }

  .chart-wrapper--fullscreen .chart-container {
    height: 100vh;
    border-radius: 0;
  }

  .fullscreen-button {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 10;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    border: 0;
    border-radius: 999px;
    padding: 9px 14px;
    background: #172033;
    color: white;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 8px 20px rgba(23, 32, 51, 0.22);
  }
  .fullscreen-button:hover { background: #2a3550; }

  .chart-container {
    height: calc(100vh - 190px);
    min-height: 620px;
    border-radius: 24px;
    overflow: hidden;
    background: white;
    box-shadow: inset 0 0 0 1px rgba(23, 32, 51, 0.08);
  }

  .node-card {
    width: 250px;
    min-height: 145px;
    border-radius: 20px;
    padding: 16px;
    background: white;
    border: 1px solid rgba(23, 32, 51, 0.16);
    box-shadow: 0 12px 30px rgba(23, 32, 51, 0.12);
    overflow: hidden;
  }

  .node-group { background: #172033; color: white; }
  .node-subsidiary { border: 2px solid #6377ff; }

  .node-name { font-weight: 850; font-size: 18px; line-height: 1.15; }
  .node-role { margin-top: 6px; color: #687086; font-size: 13px; font-weight: 650; }
  .node-group .node-role { color: rgba(255,255,255,.78); }
  .node-email { margin-top: 8px; color: #12a87b; font-size: 12px; word-break: break-all; }
  .node-note { margin-top: 8px; color: #7d8496; font-size: 12px; line-height: 1.3; }
  .node-group .node-note { color: rgba(255,255,255,.7); }
  .node-button { margin-top: 12px; font-size: 12px; padding: 8px 10px; background: #6377ff; }

  .chart-toggle-button {
    width: 44px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    background: #172033;
    color: white;
    font-size: 12px;
    font-weight: 800;
    box-shadow: 0 8px 18px rgba(23, 32, 51, 0.18);
  }

  .sidebar-overlay {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(23, 32, 51, 0.3);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.25s ease;
  }
  .sidebar-overlay--visible {
    opacity: 1;
    pointer-events: auto;
  }

  .detail-panel {
    position: fixed;
    top: 0;
    right: 0;
    width: min(400px, 100vw);
    height: 100vh;
    z-index: 50;
    background: white;
    box-shadow: -8px 0 40px rgba(23, 32, 51, 0.18);
    display: flex;
    flex-direction: column;
    transform: translateX(100%);
    transition: transform 0.3s cubic-bezier(0.32, 0, 0.15, 1);
    overflow: hidden;
  }
  .detail-panel--open {
    transform: translateX(0);
  }

  .panel-header {
    position: relative;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 28px 24px;
    background: #172033;
    color: white;
    flex-shrink: 0;
  }
  .panel-header--subsidiary {
    background: #6377ff;
  }

  .panel-portrait {
    width: 128px;
    height: 128px;
    flex-shrink: 0;
    border-radius: 18px;
    object-fit: cover;
    border: 2px solid rgba(255, 255, 255, 0.25);
  }

  .panel-header-text {
    flex: 1;
    min-width: 0;
  }

  .panel-name {
    margin: 0 0 4px;
    font-size: 18px;
    font-weight: 600;
    color: white;
    line-height: 1.15;
  }
  
  .panel-name.company {
    font-size: 30px;
  }

  .panel-role {
    margin: 0;
    font-size: 16px;
    font-weight: 400;
    color: rgba(255, 255, 255, 0.72);
  }

  .close-button {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.15);
    color: white;
    cursor: pointer;
    font-size: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }
  .close-button:hover { background: rgba(255, 255, 255, 0.25); }

  .panel-body {
    flex: 1;
    overflow-y: auto;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .panel-section-title {
    margin: 0 0 10px;
    font-size: 24px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .1em;
    color: #687086;
  }

  .panel-email {
    display: block;
    margin-bottom: 6px;
    color: #12a87b;
    font-weight: 700;
    font-size: 14px;
    word-break: break-all;
    text-decoration: none;
  }
  .panel-email:hover { text-decoration: underline; }

  .panel-phone {
    margin: 4px 0 0;
    font-size: 14px;
    color: #172033;
  }
  .panel-phone span {
    font-weight: 700;
    color: #687086;
    margin-right: 4px;
  }

  .panel-note {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
    color: #687086;
  }
  .panel-note p { margin: 0 0 6px; }
  .panel-note p:last-child { margin-bottom: 0; }
  .panel-note ul, .panel-note ol { margin: 0 0 6px; padding-left: 20px; }
  .panel-note li { margin-bottom: 2px; }
  .panel-note strong { color: #172033; }
  .panel-note em { font-style: italic; }

  @media (max-width: 800px) {
    .app-shell { padding: 12px; }
    .app-header { flex-direction: column; padding: 18px; border-radius: 18px; }
    .app-header h1 { font-size: 24px; }
    .header-actions { justify-content: flex-start; }
    .toolbar { padding: 14px; border-radius: 18px; }
    .chart-container { height: 72vh; min-height: 520px; border-radius: 18px; }
    .chart-wrapper--fullscreen .chart-container { height: 100vh; border-radius: 0; }
    .detail-panel { width: 100vw; }
  }
`;
