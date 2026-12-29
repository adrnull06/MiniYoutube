'use client';

import { useState, useEffect, useMemo } from 'react';
import styles from './page.module.css';

const normalizarTexto = (texto = '') =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const formatViews = (views) => {
  const total = Number(views) || 0;
  if (total >= 1000000) return `${(total / 1000000).toFixed(1)}M`;
  if (total >= 1000) return `${(total / 1000).toFixed(1)}K`;
  return total.toString();
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  const fecha = new Date(dateString);
  if (Number.isNaN(fecha.getTime())) return '';

  const diffMs = Date.now() - fecha.getTime();
  if (diffMs < 0) return 'hoy';

  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'hoy';
  if (diffDays === 1) return 'hace 1 día';
  if (diffDays < 30) return `hace ${diffDays} días`;
  if (diffDays < 365) return `hace ${Math.floor(diffDays / 30)} meses`;
  return `hace ${Math.floor(diffDays / 365)} años`;
};

const formatDuration = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  return `${minutos}:${String(segundos).padStart(2, '0')}`;
};

function VideoCard({ video }) {
  const [duracion, setDuracion] = useState(null);
  const [noDisponible, setNoDisponible] = useState(false);

  const fecha = formatDate(video.uploadedAt);
  const vistas = formatViews(video.views);

  return (
    <article className={styles.videoCard}>
      <div className={styles.videoThumbnail}>
        <video
          className={styles.videoPlayer}
          controls
          preload="metadata"
          playsInline
          poster="/hola.jpeg"
          onLoadedMetadata={(event) =>
            setDuracion(formatDuration(event.currentTarget.duration))
          }
          onError={() => setNoDisponible(true)}
        >
          <source src={video.videoUrl} type="video/mp4" />
          Tu navegador no soporta videos.
        </video>
        {duracion && !noDisponible && (
          <span className={styles.videoDuration}>{duracion}</span>
        )}
      </div>

      <div className={styles.videoInfo}>
        <h3 className={styles.videoTitle}>{video.title}</h3>
        <p className={styles.videoDescription}>
          {video.description || 'Sin descripción'}
        </p>

        <div className={styles.videoMeta}>
          <span className={styles.videoViews}>👁 {vistas} vistas</span>
          {fecha && <span className={styles.videoDate}>📅 {fecha}</span>}
        </div>

        {noDisponible && (
          <p className={styles.videoUnavailable}>
            No se pudo cargar el video. Revisa la URL en Azure Blob Storage o
            el archivo en public/videos.
          </p>
        )}
      </div>
    </article>
  );
}

export default function Home() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  const fetchVideos = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/videos', { cache: 'no-store' });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const data = await response.json();

      if (data.success) {
        setVideos(data.data || []);
      } else {
        throw new Error(data.message || 'Error al cargar videos');
      }
    } catch (err) {
      console.error('Error fetching videos:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const videosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());
    if (!termino) return videos;

    return videos.filter((video) =>
      normalizarTexto(`${video.title || ''} ${video.description || ''}`).includes(
        termino
      )
    );
  }, [videos, busqueda]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.logo}>
            <h1>🎬 Mini YouTube</h1>
          </div>

          <form
            className={styles.searchBar}
            role="search"
            onSubmit={(event) => event.preventDefault()}
          >
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Buscar videos..."
              aria-label="Buscar videos por título o descripción"
              className={styles.searchInput}
            />
            {busqueda && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
              >
                ×
              </button>
            )}
            <button type="submit" className={styles.searchButton} aria-label="Buscar">
              🔍
            </button>
          </form>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.container}>
          {loading ? (
            <div className={styles.loading}>
              <div className={styles.spinner}></div>
              <p>Cargando videos...</p>
            </div>
          ) : error ? (
            <div className={styles.error}>
              <h2>❌ Error al cargar videos</h2>
              <p>{error}</p>
              <button onClick={fetchVideos} className={styles.retryButton}>
                Reintentar
              </button>
            </div>
          ) : videos.length === 0 ? (
            <div className={styles.noVideos}>
              <h2>📹 No hay videos disponibles</h2>
              <p>No se encontraron videos en la base de datos.</p>
            </div>
          ) : (
            <>
              <p className={styles.resultsInfo}>
                {busqueda.trim()
                  ? `Mostrando ${videosFiltrados.length} de ${videos.length} videos para "${busqueda.trim()}"`
                  : `${videos.length} videos disponibles`}
              </p>

              {videosFiltrados.length === 0 ? (
                <div className={styles.noVideos}>
                  <h2>🔍 Sin resultados</h2>
                  <p>No hay videos que coincidan con tu búsqueda.</p>
                  <button
                    type="button"
                    className={styles.retryButton}
                    onClick={() => setBusqueda('')}
                  >
                    Limpiar búsqueda
                  </button>
                </div>
              ) : (
                <div className={styles.videosGrid}>
                  {videosFiltrados.map((video) => (
                    <VideoCard key={video.videoId} video={video} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <footer className={styles.footer}>
        <p>
          © {new Date().getFullYear()} Mini YouTube · Next.js + SQL Server +
          Azure Blob Storage
        </p>
      </footer>
    </div>
  );
}
