import { useRef, useState } from 'react';
import { FaArrowLeft, FaCheck, FaPlus, FaSearch } from 'react-icons/fa';
import { cancoes } from '../../config/cancioneiro';
import { allTags, tagCategories } from '../../config/tags';
import { normalize } from '../../utils/normalize';
import styles from './SongbookBuilder.module.css';

const sorted = [...cancoes].sort((a, b) => a.title.localeCompare(b.title, 'pt'));

// "Mostrar" filter for the picker: only tags that some song carries, with their counts, so an
// option never leads to an empty list
const pickerGroups = tagCategories
  .map((cat) => ({
    ...cat,
    tags: cat.tags
      .map((t) => ({ ...t, count: cancoes.filter((s) => s.tags?.includes(t.value)).length }))
      .filter((t) => t.count > 0),
  }))
  .filter((cat) => cat.tags.length > 0);

function emptyMessage(tag, query) {
  if (!tag) return 'Nenhuma canção encontrada. Experimenta outra palavra do título.';
  const label = allTags.find((t) => t.value === tag).label;
  if (!query) return `Sem cânticos sugeridos para «${label}».`;
  return `Sem resultados em «${label}».`;
}

export default function SongPicker({ moment, onBack, backRef, onChoose, isSelected, onReview }) {
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState(moment?.value || '');
  const [focusedSlug, setFocusedSlug] = useState(null);
  const allSongsFilter = useRef(null);
  const query = normalize(search.trim());
  const songs = sorted.filter((song) =>
    (!tag || song.tags?.includes(tag)) && normalize(song.title).includes(query)
  );
  const focusedIndex = Math.max(0, songs.findIndex((song) => song.slug === focusedSlug));
  const keyboardList = Boolean(onReview && songs.length);

  function onSongKey(event) {
    const to = {
      ArrowUp: Math.max(0, focusedIndex - 1),
      ArrowDown: Math.min(songs.length - 1, focusedIndex + 1),
      Home: 0,
      End: songs.length - 1,
    }[event.key];
    if (to == null || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const song = event.currentTarget.children[to];
    song.focus({ preventScroll: true });
    song.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }

  function showAllSongs() {
    setTag('');
    allSongsFilter.current?.focus();
  }

  function onKeyDown(event) {
    if (moment && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onBack();
    }
  }

  return (
    <div className={`${styles.pickerCol} ${moment ? styles.momentPicker : ''}`} onKeyDown={onKeyDown}>
      {moment ? (
        <>
          <div className={styles.momentHeader}>
            <button ref={backRef} className={styles.layoutBtn} onClick={onBack}>
              <FaArrowLeft aria-hidden="true" /> Momentos
            </button>
            <h3 className={styles.colTitle}>{moment.label}</h3>
          </div>
          <div className={styles.momentFilters} role="group" aria-label="Mostrar canções">
            {[{ value: moment.value, label: 'Sugestões' }, { value: '', label: 'Todas as canções' }].map((filter) => (
              <button
                key={filter.value}
                ref={filter.value === '' ? allSongsFilter : undefined}
                className={`${styles.layoutBtn} ${tag === filter.value ? styles.layoutBtnActive : ''}`}
                aria-pressed={tag === filter.value}
                onClick={() => setTag(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </>
      ) : <h3 className={styles.colTitle}>Canções disponíveis</h3>}

      <div className={styles.pickerTools}>
        <div className={styles.searchWrapper}>
          <FaSearch size={12} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            aria-label="Procurar canção pelo título"
            placeholder="Procurar título"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        {!moment && (
          <label className={styles.pickerFilter}>
            <span className={styles.srOnly}>Mostrar</span>
            <select ref={allSongsFilter} value={tag} onChange={(e) => setTag(e.target.value)} className={styles.pickerSelect}>
              <option value="">Todas ({sorted.length})</option>
              {pickerGroups.map((cat) => (
                <optgroup key={cat.key} label={cat.label}>
                  {cat.tags.map((t) => (
                    <option key={t.value} value={t.value}>{t.label} ({t.count})</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
      {keyboardList && (
        <p id="song-keyboard-hint" className={styles.keyboardHint}>
          Usa as setas para percorrer as canções e Tab para rever a seleção.
        </p>
      )}
      <div className={styles.songListWrapper}>
        {onReview && (
          <button className={styles.reviewShortcut} onClick={onReview}>
            Saltar para as canções escolhidas
          </button>
        )}
        <div
          className={styles.songList}
          role={keyboardList ? 'toolbar' : undefined}
          aria-orientation={keyboardList ? 'vertical' : undefined}
          aria-label={keyboardList ? 'Canções disponíveis' : undefined}
          aria-describedby={keyboardList ? 'song-keyboard-hint' : undefined}
          onKeyDown={keyboardList ? onSongKey : undefined}
        >
          {songs.map((song, index) => {
            const selected = isSelected(song.slug);
            return (
              <button
                key={song.slug}
                tabIndex={keyboardList && index !== focusedIndex ? -1 : undefined}
                onFocus={keyboardList ? () => setFocusedSlug(song.slug) : undefined}
                className={`${styles.songItem} ${selected ? styles.songItemSelected : ''}`}
                onClick={() => onChoose(song)}
                aria-pressed={selected}
              >
                <span className={styles.songName}>{song.title}</span>
                {selected ? (
                  <FaCheck size={12} className={styles.songCheck} aria-hidden="true" />
                ) : (
                  <FaPlus size={12} className={styles.songAdd} aria-hidden="true" />
                )}
              </button>
            );
          })}
          {!songs.length && (
            <div className={styles.emptySearch}>
              <p role="status">{emptyMessage(tag, query)}</p>
              {tag && (
                <button className={styles.layoutBtn} onClick={showAllSongs}>
                  {query ? 'Procurar em todas as canções' : 'Ver todas as canções'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
