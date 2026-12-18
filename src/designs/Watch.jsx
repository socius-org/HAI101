import { useState } from 'react';
import './watch.css';

// Recordings of the talks, day by day: a card opens the talk's pop-up, where the video plays.

// YouTube's own thumbnail for a video: 'maxres' for the player, 'mq' (320 x 180) for the cards.
export const thumb = (id, size = 'maxres') => `https://i.ytimg.com/vi/${id}/${size}default.jpg`;

// Abstracts are plain strings; any http(s) URL in them is rendered as a link.
const URL_RE = /(https?:\/\/[^\s)]+)/g;
export const linkify = (text) =>
  text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (   // odd parts are the captured URLs
      <a key={i} href={part} target="_blank" rel="noreferrer">{part.replace(/^https?:\/\//, '')}</a>
    ) : (
      part
    )
  );

// The video itself: the thumbnail until it is clicked (or straight away with autoplay), so no YouTube
// frame loads before then. Give it key={talk.video} so a new talk starts from its own thumbnail.
export function Player({ talk, autoplay = false }) {
  const [on, setOn] = useState(autoplay);
  return (
    <div className="wt-player">
      {on ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${talk.video}?autoplay=1&rel=0`}
          title={talk.title}
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" className="wt-poster" onClick={() => setOn(true)} aria-label={`Play: ${talk.title}`}>
          <img src={thumb(talk.video)} alt="" loading="lazy" />
          <span className="wt-play" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// A card's 16:9 tile: the video's thumbnail with a play mark, or a hatched plate when there is no recording.
function Tile({ t }) {
  return (
    <span className={`wt-tile${t.video ? '' : ' is-none'}`}>
      {t.video ? (
        <>
          <img src={thumb(t.video, 'mq')} alt="" loading="lazy" />
          <span className="wt-play is-sm" aria-hidden="true" />
        </>
      ) : (
        <span className="wt-tile-none">No recording</span>
      )}
    </span>
  );
}

export default function Watch({ days, playlist, onOpen }) {
  return (
    <section className="cv-wrap wt" id="watch">
      <div className="wt-head">
        <h2 className="cv-h2">Recordings</h2>
        <a className="cv-register-btn" href={playlist} target="_blank" rel="noreferrer">
          Full playlist on YouTube
        </a>
      </div>

      <div className="wt-days">
        {days.map((d) => (
          <div key={d.id} className="wt-day">
            <div className="wt-day-head">
              <p className="cv-kicker">{d.label}</p>
              <h3>{d.date}</h3>
              <p className="wt-day-count">
                {d.talks.filter((t) => t.video).length} of {d.talks.length} recorded
              </p>
            </div>
            <ol className="wt-grid">
              {d.talks.map((t) => (
                <li key={t.key}>
                  <button type="button" className="wt-card" aria-haspopup="dialog" onClick={() => onOpen(t)}>
                    <Tile t={t} />
                    <span className="wt-card-title">{t.title}</span>
                    <span className="wt-card-who">
                      {t.who} <span>· {t.from}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
