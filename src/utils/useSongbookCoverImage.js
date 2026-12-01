import { useEffect, useState } from 'react';

// Keep the larger PNG out of the song draft so a full image store cannot block song edits.
const KEY = 'cancioneiro-cover-image';
let unsavedCover = null;

function readCover() {
  if (unsavedCover) return unsavedCover;
  try {
    const image = localStorage.getItem(KEY);
    return { image: image?.startsWith('data:image/png;base64,') ? image : null, saveFailed: false };
  } catch {
    return { image: null, saveFailed: false };
  }
}

export function useSongbookCoverImage() {
  const [cover, setCover] = useState(readCover);

  useEffect(() => {
    function syncCover(event) {
      if (event.key !== KEY && event.key !== null) return;
      unsavedCover = null;
      setCover(readCover());
    }
    window.addEventListener('storage', syncCover);
    return () => window.removeEventListener('storage', syncCover);
  }, []);

  function changeImage(image) {
    try {
      if (image) localStorage.setItem(KEY, image);
      else localStorage.removeItem(KEY);
      unsavedCover = null;
      setCover({ image, saveFailed: false });
    } catch {
      // Even with storage disabled, closing and reopening this builder keeps the choice.
      unsavedCover = { image, saveFailed: true };
      setCover(unsavedCover);
    }
  }

  return { ...cover, changeImage };
}
