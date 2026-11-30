import { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import { FaMusic, FaTimes, FaGripVertical, FaPlus, FaCheck, FaDownload, FaImage, FaBookOpen, FaFileAlt, FaChevronUp, FaChevronDown } from 'react-icons/fa';
import { cancoes } from '../../config/cancioneiro';
import { massMoments } from '../../config/tags';
import { useModalDialog } from '../../utils/useModalDialog';
import { useSongbookCoverImage } from '../../utils/useSongbookCoverImage';
import { printableCoverText } from '../../utils/printableCoverText';
import { useSongbookDraft, useDraftSaveFailed, retryDraftSave, updateDraft, updateCover, toggleSong as toggleDraftSong } from '../../utils/songbookSelection';
import SongPicker from './SongPicker';
import styles from './SongbookBuilder.module.css';
import dialog from '../../styles/dialog.module.css';

const bySlug = new Map(cancoes.map((s) => [s.slug, s]));

function MassPicker({ choices }) {
  const [moment, setMoment] = useState(null);
  const lastMoment = useRef(null);
  const slotList = useRef(null);
  const backButton = useRef(null);

  useLayoutEffect(() => {
    if (moment) backButton.current?.focus();
    else if (lastMoment.current) slotList.current?.querySelector(`[data-moment="${lastMoment.current}"]`)?.focus();
  }, [moment]);

  function assignSong(value, slug) {
    updateDraft((draft) => ({ massChoices: { ...draft.massChoices, [value]: slug } }));
  }

  if (moment) {
    return (
      <SongPicker
        moment={moment}
        backRef={backButton}
        onBack={() => setMoment(null)}
        isSelected={(slug) => choices[moment.value] === slug}
        onChoose={(song) => {
          assignSong(moment.value, song.slug);
          setMoment(null);
        }}
      />
    );
  }

  return (
    <div className={styles.pickerCol}>
      <h3 className={styles.colTitle}>Momentos da Missa</h3>
      <p className={styles.formatHint}>Escolhe os momentos da Missa. Só os que tiverem cântico entram no PDF.</p>
      <div className={styles.massFields} ref={slotList}>
        {massMoments.map((item) => {
          const song = bySlug.get(choices[item.value]);
          return (
            <div className={styles.momentRow} key={item.value}>
              <button
                data-moment={item.value}
                className={`${styles.songItem} ${styles.momentSlot} ${song ? styles.songItemSelected : ''}`}
                onClick={() => {
                  lastMoment.current = item.value;
                  setMoment(item);
                }}
              >
                <span className={styles.field}>
                  <strong className={styles.momentName}>{item.label}</strong>
                  <span className={styles.momentChoice}>{song?.title || 'Escolher cântico'}</span>
                </span>
                {song ? <FaMusic aria-hidden="true" /> : <FaPlus aria-hidden="true" />}
              </button>
              {song && (
                <button
                  className={styles.removeBtn}
                  aria-label={`Retirar cântico de ${item.label}`}
                  onClick={(event) => {
                    event.currentTarget.previousElementSibling.focus();
                    assignSong(item.value, '');
                  }}
                >
                  <FaTimes aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// What each format prints, shown under the choice
const FORMAT_HINTS = {
  vertical: 'Folhas A4 ao alto, com as canções em duas colunas.',
  horizontal: 'Folhas A4 deitadas, com uma a três colunas conforme o tamanho de cada canção.',
  booklet: 'Duas páginas A5 por lado de cada folha A4, para dobrar ao meio.',
};

// How the confirmation names each format, and the one printing step each needs
const FORMAT_DONE = {
  vertical: { name: 'Vertical', tip: 'Imprime em A4, ao alto.' },
  horizontal: { name: 'Horizontal', tip: 'Imprime em A4, com a folha deitada.' },
  booklet: {
    name: 'Livro A5',
    printerSetting: 'Virar pela margem curta',
    tip: 'Imprime frente e verso em A4 na horizontal. Dobra as folhas ao meio.',
  },
};

const loadCompilationPdf = () => import('../../utils/generateCompilationPdf');

// Any image the browser can open becomes a square PNG of at most 512px: the PDF places the cover
// image as a PNG in a square, so a portrait photo would be stretched and a camera file weigh megabytes
function toCoverPng(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      // An SVG without width/height reports 0 × 0
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      const side = Math.min(512, Math.max(w, h));
      const k = side / Math.max(w, h);
      const canvas = document.createElement('canvas');
      canvas.width = side;
      canvas.height = side;
      try {
        canvas.getContext('2d').drawImage(img, (side - w * k) / 2, (side - h * k) / 2, w * k, h * k);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable image'));
    };
    img.src = url;
  });
}

export default function SongbookBuilder({ onClose, triggerRef }) {
  // Chosen songs and settings live in the shared draft: they survive closing the builder and are
  // also filled from the song list and the song pages
  const draft = useSongbookDraft();
  const draftSaveFailed = useDraftSaveFailed();
  const { layout, includeChords, solfege } = draft;
  const { title, description } = draft.covers[draft.mode];
  const isMass = draft.mode === 'missa';
  const defaultTitle = isMass ? 'Cânticos da Missa' : 'Cancioneiro';
  const coverTitle = printableCoverText(title) || defaultTitle;
  const coverDescription = printableCoverText(description);
  const showTitleHint = Boolean(title.trim()) && title.trim().normalize('NFC') !== coverTitle;
  const showDescriptionHint = description.trim().normalize('NFC') !== coverDescription;
  const selected = isMass ? massMoments.flatMap(({ value, label }) => {
    const song = bySlug.get(draft.massChoices[value]);
    return song ? [{ ...song, title: `${label} — ${song.title}` }] : [];
  }) : draft.slugs.map((slug) => bySlug.get(slug)).filter(Boolean);
  const setSelected = (next) => {
    const items = typeof next === 'function' ? next(selected) : next;
    updateDraft({ slugs: items.map((song) => song.slug) });
  };
  const setLayout = (v) => updateDraft({ layout: v });
  const setIncludeChords = (fn) => updateDraft((d) => ({ includeChords: fn(d.includeChords) }));
  const setSolfege = (fn) => updateDraft((d) => ({ solfege: fn(d.solfege) }));
  const [generating, setGenerating] = useState(false);
  // Guards double taps within one frame, before the disabled state renders
  const generatingRef = useRef(false);
  const { image: customLogo, saveFailed: logoSaveFailed, changeImage } = useSongbookCoverImage();
  const logoRequest = useRef(0);
  const [readingLogo, setReadingLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  // The songs a «Retirar todas» took away, so one tap can put them back
  const [cleared, setCleared] = useState(null);
  // Only show the result while its songs, cover and print settings still match the draft.
  const [exportResult, setExportResult] = useState(null);
  const resultRef = useRef(null);
  const draftKey = JSON.stringify([draft.mode, isMass ? draft.massChoices : draft.slugs, coverTitle, coverDescription, layout, includeChords, solfege]);
  const currentResult = exportResult?.key === draftKey && exportResult.logo === customLogo ? exportResult : null;
  const done = currentResult?.status === 'ready';
  useEffect(() => {
    if (currentResult) resultRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentResult]);
  const undoRef = useRef(null);
  const panelRef = useRef(null);
  const downloadRef = useRef(null);
  useModalDialog(panelRef, onClose, triggerRef);

  const selectionPanel = useRef(null);
  const printPanel = useRef(null);
  useLayoutEffect(() => {
    const desktop = window.matchMedia('(min-width: 769px)');
    function setDefaultPanels() {
      selectionPanel.current.open = desktop.matches;
      printPanel.current.open = desktop.matches;
    }
    setDefaultPanels();
    desktop.addEventListener('change', setDefaultPanels);
    return () => desktop.removeEventListener('change', setDefaultPanels);
  }, []);

  const logoInputRef = useRef(null);
  const dragSlug = useRef(null);
  const itemRefs = useRef({});
  const prevRects = useRef({});

  // Capture positions before React re-renders
  function captureRects() {
    const rects = {};
    for (const [slug, el] of Object.entries(itemRefs.current)) {
      if (el) rects[slug] = el.getBoundingClientRect();
    }
    prevRects.current = rects;
  }

  // After render, animate items from old position to new position (FLIP)
  useLayoutEffect(() => {
    const old = prevRects.current;
    if (!Object.keys(old).length) return;

    for (const [slug, el] of Object.entries(itemRefs.current)) {
      if (!el || !old[slug]) continue;
      const newRect = el.getBoundingClientRect();
      const deltaY = old[slug].top - newRect.top;
      if (deltaY === 0) continue;

      el.style.transition = 'none';
      el.style.transform = `translateY(${deltaY}px)`;

      requestAnimationFrame(() => {
        el.style.transition = 'transform 0.15s ease';
        el.style.transform = '';
      });
    }

    prevRects.current = {};
  }, [draft.slugs]);

  const setItemRef = useCallback((slug) => (el) => {
    if (el) itemRefs.current[slug] = el;
    else delete itemRefs.current[slug];
  }, []);

  function toggleSong(song) {
    setCleared(null);
    toggleDraftSong(song.slug);
  }

  function reviewSelection() {
    selectionPanel.current.open = true;
    selectionPanel.current.querySelector('summary').focus();
  }

  function removeSelected(song, index) {
    const neighbor = selected[index + 1] || selected[index - 1];
    const focusTarget = itemRefs.current[neighbor?.slug]?.querySelector('[data-remove-song]')
      || selectionPanel.current.querySelector('summary');
    focusTarget.focus();
    toggleSong(song);
    setAnnouncement(`«${song.title}» retirada do cancioneiro.`);
  }

  function clearAll() {
    setCleared(draft.slugs);
    setSelected([]);
    // The button goes with the list; the undo takes its place in the tab order
    requestAnimationFrame(() => undoRef.current?.focus());
  }

  function undoClear() {
    reviewSelection();
    updateDraft({ slugs: cleared });
    setAnnouncement(`${cleared.length} ${cleared.length === 1 ? 'canção reposta' : 'canções repostas'}`);
    setCleared(null);
  }

  function retrySave() {
    if (!retryDraftSave()) return;
    setAnnouncement('Alterações guardadas neste dispositivo.');
    const nextFocus = selected.length ? downloadRef.current : panelRef.current;
    nextFocus?.focus();
  }

  function handleDragStart(e, song) {
    dragSlug.current = song.slug;
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragEnter(targetSlug) {
    if (!dragSlug.current || dragSlug.current === targetSlug) return;
    captureRects();
    setSelected((prev) => {
      const fromIdx = prev.findIndex((s) => s.slug === dragSlug.current);
      const toIdx = prev.findIndex((s) => s.slug === targetSlug);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const items = [...prev];
      const [dragged] = items.splice(fromIdx, 1);
      items.splice(toIdx, 0, dragged);
      return items;
    });
  }

  function handleDragEnd() {
    dragSlug.current = null;
  }

  // Drag only works with a mouse; these buttons reorder by touch and keyboard too
  function moveSong(idx, dir) {
    const to = idx + dir;
    if (to < 0 || to >= selected.length) return;
    captureRects();
    const items = [...selected];
    const [song] = items.splice(idx, 1);
    items.splice(to, 0, song);
    setSelected(items);
    setAnnouncement(`«${song.title}» na posição ${to + 1} de ${items.length}`);
  }

  async function handleLogoUpload(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    const request = ++logoRequest.current;
    setReadingLogo(true);
    setLogoError('');
    try {
      const image = await toCoverPng(file);
      if (request === logoRequest.current && input.isConnected) changeImage(image);
    } catch {
      if (request === logoRequest.current) setLogoError('Não foi possível abrir esta imagem. Experimenta um PNG ou um JPG.');
    } finally {
      if (request === logoRequest.current) setReadingLogo(false);
    }
  }

  function removeLogo() {
    logoRequest.current++;
    setReadingLogo(false);
    setLogoError('');
    changeImage(null);
  }

  async function handleGenerate() {
    if (selected.length === 0 || generatingRef.current || readingLogo) return;
    generatingRef.current = true;
    setGenerating(true);
    setExportResult(null);
    const source = { key: draftKey, logo: customLogo };
    let generateCompilationPdf;
    try {
      ({ generateCompilationPdf } = await loadCompilationPdf());
    } catch {
      // The generator is loaded on demand, so an offline tap fails here
      setExportResult({
        ...source, status: 'error',
        message: 'Não foi possível carregar o gerador de PDF. Verifica a ligação à internet e tenta outra vez.',
      });
      generatingRef.current = false;
      setGenerating(false);
      return;
    }
    try {
      await generateCompilationPdf({
        songs: selected,
        title: coverTitle,
        description: coverDescription,
        layout,
        includeChords,
        solfege,
        customLogo,
      });
      setExportResult({ ...source, status: 'ready' });
    } catch {
      setExportResult({
        ...source, status: 'error',
        message: customLogo
          ? 'Não foi possível gerar o PDF. Tenta novamente. Se voltar a falhar, retira a imagem da capa.'
          : 'Não foi possível gerar o PDF. Tenta novamente.',
      });
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  return (
    <div className={dialog.overlay} onClick={onClose}>
      <div
        ref={panelRef}
        className={`${dialog.panel} ${styles.panel}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="builder-title"
        tabIndex={-1}
      >
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle} id="builder-title">
            <FaMusic size={16} aria-hidden="true" /> Faz o teu Cancioneiro
          </h2>
          <div className={styles.modePicker} role="group" aria-label="Modo do cancioneiro">
            {['livre', 'missa'].map((mode) => (
              <button
                key={mode}
                aria-pressed={draft.mode === mode}
                onClick={() => updateDraft({ mode })}
              >
                {mode === 'missa' ? 'Missa' : 'Livre'}
              </button>
            ))}
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Fechar">
            <FaTimes size={16} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.workspace}>
          {isMass ? (
            <MassPicker choices={draft.massChoices} />
          ) : (
            <SongPicker
              onChoose={toggleSong}
              isSelected={(slug) => draft.slugs.includes(slug)}
              onReview={reviewSelection}
            />
          )}
          <div className={styles.builderCol}>
            <details ref={selectionPanel} className={styles.disclosure}>
              <summary>Canções escolhidas</summary>
              {!isMass && selected.length > 0 && (
                <button className={styles.clearBtn} onClick={clearAll}>
                  Retirar todas
                </button>
              )}

              {isMass && selected.length > 0 ? (
                <ul className={styles.massSummary}>
                  {selected.map((song) => <li key={song.title}>{song.title}</li>)}
                </ul>
              ) : !isMass && selected.length === 0 && cleared?.length > 0 ? (
                <p className={styles.emptyMsg} role="status">
                  {cleared.length === 1 ? 'Retiraste 1 canção.' : `Retiraste ${cleared.length} canções.`}{' '}
                  <button ref={undoRef} className={styles.undoBtn} onClick={undoClear}>Repor</button>
                </p>
              ) : selected.length === 0 ? (
                <p className={styles.emptyMsg}>
                  {isMass ? 'Escolhe um cântico num dos momentos da Missa.' : 'Escolhe as canções que queres incluir. Podes ordená-las aqui.'}
                </p>
              ) : (
                <div className={styles.selectedList}>
                  {selected.map((song, idx) => (
                    <div
                      key={song.slug}
                      ref={setItemRef(song.slug)}
                      className={styles.selectedItem}
                      draggable
                      onDragStart={(e) => handleDragStart(e, song)}
                      onDragEnter={() => handleDragEnter(song.slug)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => e.preventDefault()}
                    >
                      <FaGripVertical size={12} className={styles.grip} aria-hidden="true" />
                      <span className={styles.selectedNum}>{idx + 1}.</span>
                      <span className={styles.selectedName}>{song.title}</span>
                      {/* aria-disabled, not disabled: a disabled button would drop focus as its song reaches the end */}
                      <button
                        className={styles.removeBtn}
                        onClick={() => moveSong(idx, -1)}
                        aria-disabled={idx === 0 || undefined}
                        aria-label={`Subir «${song.title}»`}
                      >
                        <FaChevronUp size={10} aria-hidden="true" />
                      </button>
                      <button
                        className={styles.removeBtn}
                        onClick={() => moveSong(idx, 1)}
                        aria-disabled={idx === selected.length - 1 || undefined}
                        aria-label={`Descer «${song.title}»`}
                      >
                        <FaChevronDown size={10} aria-hidden="true" />
                      </button>
                      <button
                        className={styles.removeBtn}
                        data-remove-song
                        onClick={() => removeSelected(song, idx)}
                        aria-label={`Remover «${song.title}»`}
                      >
                        <FaTimes size={10} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </details>

            <p className={styles.srOnly} aria-live="polite">{announcement}</p>

            <details ref={printPanel} className={styles.disclosure}>
              <summary>Capa e impressão</summary>
              <div className={styles.settings}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="cover-title">Título da capa</label>
                  <input
                    id="cover-title"
                    aria-describedby={showTitleHint ? 'cover-title-hint' : undefined}
                    type="text"
                    placeholder={defaultTitle}
                    maxLength={60}
                    value={title}
                    onChange={(e) => updateCover(draft.mode, { title: e.target.value })}
                    className={styles.input}
                  />
                  {showTitleHint && (
                    <p id="cover-title-hint" className={styles.coverHint} role="status">
                      O título no PDF será «{coverTitle}».
                    </p>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="cover-description">Descrição (opcional)</label>
                  <textarea
                    id="cover-description"
                    aria-describedby={showDescriptionHint ? 'cover-description-hint' : undefined}
                    placeholder="Aparece na capa, por baixo do título"
                    maxLength={200}
                    value={description}
                    onChange={(e) => updateCover(draft.mode, { description: e.target.value })}
                    className={styles.textarea}
                    rows={2}
                  />
                  {showDescriptionHint && (
                    <p id="cover-description-hint" className={styles.coverHint} role="status">
                      {coverDescription ? `No PDF, a descrição será «${coverDescription}».` : 'A descrição ficará em branco no PDF.'}
                    </p>
                  )}
                </div>
                <div className={styles.layoutPicker} role="group" aria-labelledby="builder-format">
                  <span className={styles.layoutLabel} id="builder-format">Formato:</span>
                  <button
                    className={`${styles.layoutBtn} ${layout === 'vertical' ? styles.layoutBtnActive : ''}`}
                    onClick={() => setLayout('vertical')}
                    aria-pressed={layout === 'vertical'}
                  >
                    <FaFileAlt size={11} aria-hidden="true" />
                    Vertical
                  </button>
                  <button
                    className={`${styles.layoutBtn} ${layout === 'horizontal' ? styles.layoutBtnActive : ''}`}
                    onClick={() => setLayout('horizontal')}
                    aria-pressed={layout === 'horizontal'}
                  >
                    <FaFileAlt size={11} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true" />
                    Horizontal
                  </button>
                  <button
                    className={`${styles.layoutBtn} ${layout === 'booklet' ? styles.layoutBtnActive : ''}`}
                    onClick={() => setLayout('booklet')}
                    aria-pressed={layout === 'booklet'}
                  >
                    <FaBookOpen size={11} aria-hidden="true" />
                    Livro
                  </button>
                </div>
                <p className={styles.formatHint} aria-live="polite">{FORMAT_HINTS[layout]}</p>
                <div className={styles.optionsRow}>
                  <div className={styles.logoUpload}>
                    <span className={styles.layoutLabel}>Capa:</span>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className={styles.hiddenInput}
                    />
                    <button
                      className={`${styles.layoutBtn} ${customLogo ? styles.layoutBtnActive : ''}`}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <FaImage size={11} aria-hidden="true" />
                      {customLogo ? 'Trocar imagem' : 'Trocar o logótipo'}
                    </button>
                    {customLogo && (
                      <>
                        <img src={customLogo} alt="Imagem escolhida para a capa" className={styles.logoPreview} />
                        <button
                          className={styles.removeLogoBtn}
                          onClick={removeLogo}
                          aria-label="Voltar ao logótipo do Agrupamento"
                        >
                          <FaTimes size={10} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                  {logoError && <p className={styles.logoError} role="alert">{logoError}</p>}
                  {logoSaveFailed && (
                    <p className={styles.logoError} role="status">
                      A alteração à imagem da capa só fica guardada até saíres desta página. Descarrega o PDF antes de sair.
                    </p>
                  )}
                  <div className={styles.switchGroup}>
                    <button
                      className={styles.chordToggle}
                      onClick={() => setIncludeChords((v) => !v)}
                      role="switch"
                      aria-checked={includeChords}
                      aria-label="Incluir acordes"
                    >
                      Acordes
                      <span className={styles.switchTrack} aria-hidden="true">
                        <span className={styles.switchThumb} />
                      </span>
                    </button>
                    {/* A choice between two namings, not an on/off: two buttons, like the formats */}
                    {includeChords && (
                      <div className={styles.switchRow} role="group" aria-label="Nomes dos acordes">
                        <button
                          className={`${styles.layoutBtn} ${!solfege ? styles.layoutBtnActive : ''}`}
                          onClick={() => setSolfege(() => false)}
                          aria-pressed={!solfege}
                        >
                          C D E
                        </button>
                        <button
                          className={`${styles.layoutBtn} ${solfege ? styles.layoutBtnActive : ''}`}
                          onClick={() => setSolfege(() => true)}
                          aria-pressed={solfege}
                        >
                          Dó Ré Mi
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </details>

            {done && (
              <div className={styles.done} role="status" ref={resultRef}>
                <FaCheck size={14} className={styles.doneIcon} aria-hidden="true" />
                <div>
                  <p className={styles.doneTitle}>«{coverTitle}» está pronto</p>
                  <p className={styles.doneMeta}>
                    {selected.length} {selected.length === 1 ? 'canção' : 'canções'} · {FORMAT_DONE[layout].name}
                    {includeChords ? ` · acordes em ${solfege ? 'Dó Ré Mi' : 'C D E'}` : ' · só letras'}
                  </p>
                  <p className={styles.doneTip}>
                    {FORMAT_DONE[layout].printerSetting && (
                      <strong className={styles.printerSetting}>{FORMAT_DONE[layout].printerSetting}</strong>
                    )}
                    {FORMAT_DONE[layout].tip}
                  </p>
                </div>
              </div>
            )}

            {currentResult?.status === 'error' && (
              <p className={styles.generateError} role="alert" ref={resultRef}>{currentResult.message}</p>
            )}
          </div>
        </div>

        {draftSaveFailed && (
          <div className={styles.draftWarning}>
            <p id="draft-save-warning" role="alert">Não foi possível guardar o rascunho. Se fechares ou recarregares a página, perdes as últimas alterações.</p>
            <button className={styles.undoBtn} onClick={retrySave}>Tentar guardar</button>
          </div>
        )}
        <div className={styles.downloadBar}>
          <span role="status">
            {selected.length} {selected.length === 1 ? 'canção escolhida' : 'canções escolhidas'}
          </span>
          <button
            ref={downloadRef}
            className={styles.generateBtn}
            disabled={!selected.length}
            aria-disabled={generating || readingLogo || undefined}
            aria-describedby={draftSaveFailed ? 'draft-save-warning' : undefined}
            onClick={handleGenerate}
          >
            <FaDownload size={14} aria-hidden="true" />
            {readingLogo ? 'A preparar a imagem…' : generating ? 'A preparar o PDF…' : done ? 'Descarregar outra vez' : 'Descarregar PDF'}
          </button>
        </div>
      </div>
    </div>
  );
}
