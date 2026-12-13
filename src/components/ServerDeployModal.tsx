import React, { useMemo, useState } from 'react';
import { Check, Copy, Database, Download, FileCode2, Server, X } from 'lucide-react';
import supabaseSchemaSql from '../../supabase/schema.sql?raw';
import renderPackageJson from '../../render-server/package.json?raw';
import renderYaml from '../../render-server/render.yaml?raw';
import renderEnvExample from '../../render-server/.env.example?raw';
import renderReadme from '../../render-server/README.md?raw';
import renderServerJs from '../../render-server/src/server.js?raw';
import {
  ArchiveEntry,
  buildTarBlob,
  buildTarGzBlob,
  buildZipBlob,
  triggerBlobDownload,
} from '../utils/archiveBuilder';

interface ServerDeployModalProps {
  onClose: () => void;
}

type BundleFileKey = 'schema.sql' | 'src/server.js' | 'package.json' | 'render.yaml' | '.env.example';

export const ServerDeployModal: React.FC<ServerDeployModalProps> = ({ onClose }) => {
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<BundleFileKey>('schema.sql');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const serverEntries: ArchiveEntry[] = useMemo(
    () => [
      { path: 'package.json', content: renderPackageJson },
      { path: 'render.yaml', content: renderYaml },
      { path: '.env.example', content: renderEnvExample },
      { path: 'README.md', content: renderReadme },
      { path: 'src/server.js', content: renderServerJs },
      { path: 'supabase/schema.sql', content: supabaseSchemaSql },
    ],
    []
  );

  const fileMap: Record<BundleFileKey, string> = useMemo(
    () => ({
      'schema.sql': supabaseSchemaSql,
      'src/server.js': renderServerJs,
      'package.json': renderPackageJson,
      'render.yaml': renderYaml,
      '.env.example': renderEnvExample,
    }),
    []
  );

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedFile(label);
    window.setTimeout(() => setCopiedFile(null), 2000);
  };

  const handleDownloadTarGz = async () => {
    const blob = await buildTarGzBlob(serverEntries);
    const isGzip = typeof CompressionStream !== 'undefined';
    const filename = isGzip
      ? 'justice-rivals-render-server.tar.gz'
      : 'justice-rivals-render-server.tar';
    triggerBlobDownload(blob, filename);
    setDownloadNotice(`Descargado ${filename} (ábrelo con 7-Zip o ZArchiver)`);
    window.setTimeout(() => setDownloadNotice(null), 4000);
  };

  const handleDownloadTar = () => {
    const blob = buildTarBlob(serverEntries);
    triggerBlobDownload(blob, 'justice-rivals-render-server.tar');
    setDownloadNotice('Descargado .tar sin compresión (compatible 100% con 7-Zip y ZArchiver)');
    window.setTimeout(() => setDownloadNotice(null), 4000);
  };

  const handleDownloadZip = () => {
    const blob = buildZipBlob(serverEntries);
    triggerBlobDownload(blob, 'justice-rivals-render-server.zip');
    setDownloadNotice('Descargado .zip generado directo en memoria');
    window.setTimeout(() => setDownloadNotice(null), 4000);
  };

  const handleDownloadSql = () => {
    const blob = new Blob([supabaseSchemaSql], { type: 'text/sql;charset=utf-8' });
    triggerBlobDownload(blob, 'supabase-schema.sql');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/80 pointer-events-auto">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#0b111b] border border-white/20 rounded-sm shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Server className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                Servidor Multijugador (Render + Supabase SQL)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Supabase vinculado: <span className="text-sky-300">qsphgeqwlhipxhansvlg.supabase.co</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white bg-white/5 border border-white/15 rounded-xs cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* Card 1: Descargas para 7-Zip / ZArchiver / WinRAR */}
          <div className="p-3.5 bg-[#070b12] border border-emerald-400/35 rounded-sm space-y-2.5">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-sm font-bold text-white">1. Descargar Servidor para Render (Compatible con 7-Zip / ZArchiver)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadTarGz}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xs cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>.TAR.GZ (7-Zip / Render)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTar}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-amber-100 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 rounded-xs cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>.TAR (Sin Compresión)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadZip}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-sky-100 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 rounded-xs cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>.ZIP Reparado</span>
              </button>
            </div>

            {downloadNotice && (
              <div className="px-2.5 py-1.5 text-xs font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/40 rounded-xs">
                {downloadNotice}
              </div>
            )}

            <p className="text-[11px] text-slate-300 leading-relaxed">
              Los botones generan el paquete directamente en memoria (no fallan por cookies). Recomendado en móvil/PC: <strong className="text-emerald-300">.TAR.GZ</strong> o <strong className="text-amber-300">.TAR</strong> en <strong>7-Zip / ZArchiver / WinRAR</strong>. Si usas la vista previa incrustada y tu navegador bloquea descargas, toca arriba <em>&quot;Abrir en pestaña&quot;</em>.
            </p>
            <div className="text-[11px] text-slate-400 bg-white/[0.03] border border-white/10 p-2 rounded-xs space-y-0.5">
              <div><strong className="text-slate-200">Render Build:</strong> npm install · <strong className="text-slate-200">Start:</strong> npm start · <strong className="text-slate-200">Health:</strong> /health</div>
              <div><strong className="text-slate-200">SUPABASE_URL:</strong> https://qsphgeqwlhipxhansvlg.supabase.co</div>
              <div><strong className="text-slate-200">SUPABASE_SERVICE_ROLE_KEY:</strong> pégala desde Supabase → Project Settings → API</div>
            </div>
          </div>

          {/* Card 2: Visor y Copiado directo de SQL y archivos del servidor */}
          <div className="p-3.5 bg-[#070b12] border border-sky-400/35 rounded-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeFile === 'schema.sql' ? (
                  <Database className="w-4 h-4 text-sky-400" />
                ) : (
                  <FileCode2 className="w-4 h-4 text-sky-400" />
                )}
                <span className="text-sm font-bold text-white">
                  2. {activeFile === 'schema.sql' ? 'SQL para Supabase (Cuentas, Clanes y Mapas)' : `Archivo: ${activeFile}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeFile === 'schema.sql' && (
                  <button
                    type="button"
                    onClick={handleDownloadSql}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-200 bg-white/8 hover:bg-white/15 border border-white/15 rounded-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.SQL</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyText(fileMap[activeFile], activeFile)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-xs cursor-pointer"
                >
                  {copiedFile === activeFile ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedFile === activeFile ? '¡Copiado!' : `Copiar ${activeFile}`}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {(['schema.sql', 'src/server.js', 'package.json', 'render.yaml', '.env.example'] as BundleFileKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveFile(key)}
                  className={`px-2.5 py-1.5 text-[11px] font-mono-tabular font-bold rounded-xs border cursor-pointer ${
                    activeFile === key
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : 'bg-white/5 text-slate-300 border-white/15 hover:text-white'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-300">
              {activeFile === 'schema.sql'
                ? 'Copia este SQL y pégalo en Supabase (qsphgeqwlhipxhansvlg) → SQL Editor → New query → Run.'
                : 'También puedes copiar este archivo directamente si prefieres subirlo a GitHub sin descomprimir.'}
            </p>
            <textarea
              readOnly
              value={fileMap[activeFile]}
              spellCheck={false}
              className="w-full h-52 sm:h-60 p-2.5 font-mono-tabular text-[11px] leading-relaxed text-sky-100 bg-[#04070c] border border-white/15 rounded-xs resize-none focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
