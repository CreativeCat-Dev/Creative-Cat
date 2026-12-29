"use client";

import {
  CaretLeft,
  CaretRight,
  CornersOut,
  Pause,
  Play,
  SpeakerHigh,
  SpeakerSlash,
} from "@phosphor-icons/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CaseStudyVideo } from "@/lib/case-study";

type CaseVideoGalleryProps = {
  videos: readonly CaseStudyVideo[];
  projectName: string;
};

function videoMimeType(src: string): string {
  const lower = src.toLowerCase();
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".ogg") || lower.endsWith(".ogv")) return "video/ogg";
  return "video/mp4";
}

function padIndex(i: number): string {
  return String(i + 1).padStart(2, "0");
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function CaseVideoGallery({
  videos,
  projectName,
}: CaseVideoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingAutoPlay = useRef(false);

  const active = videos[activeIndex] ?? videos[0];
  const progress =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const selectVideo = useCallback(
    (index: number, autoPlay = true) => {
      if (index === activeIndex) {
        const el = videoRef.current;
        if (!el) return;
        if (el.paused) {
          setHasStarted(true);
          void el.play().catch(() => setIsPlaying(false));
        } else {
          el.pause();
        }
        return;
      }
      pendingAutoPlay.current = autoPlay;
      setCurrentTime(0);
      setDuration(0);
      setHasStarted(autoPlay);
      setIsPlaying(false);
      setActiveIndex(index);
    },
    [activeIndex],
  );

  const step = useCallback(
    (delta: number) => {
      if (videos.length <= 1) return;
      const next = (activeIndex + delta + videos.length) % videos.length;
      selectVideo(next, hasStarted);
    },
    [activeIndex, hasStarted, selectVideo, videos.length],
  );

  const isInitialMount = useRef(true);

  useEffect(() => {
    // Skip eager network load on initial mount so below-the-fold videos download
    // 0 bytes until the user clicks Play or selects a different reel.
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    el.load();
    if (pendingAutoPlay.current) {
      pendingAutoPlay.current = false;
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [activeIndex]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      setHasStarted(true);
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  }, []);

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = videoRef.current;
      if (!el || !duration) return;
      const value = Number(e.target.value);
      const nextTime = (value / 100) * duration;
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    },
    [duration],
  );

  const toggleFullscreen = useCallback(() => {
    const container = stageRef.current;
    const el = videoRef.current;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (container?.requestFullscreen) {
      void container.requestFullscreen();
    } else if (el?.requestFullscreen) {
      void el.requestFullscreen();
    }
  }, []);

  if (!active) return null;

  const otherItems = videos
    .map((video, index) => ({ video, index }))
    .filter(({ index }) => index !== 0);

  const highlightCards = otherItems.slice(0, 2);
  const playlistRows = otherItems.slice(2);

  return (
    <div data-case-motion-gallery>
      {/* Subtle decorative coral ribbon behind top-right corner */}
      <svg
        aria-hidden
        data-mv-ribbon
        viewBox="0 0 520 260"
        fill="none"
        preserveAspectRatio="xMaxYMin slice"
      >
        <defs>
          <linearGradient id="mvRibbonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF1C43" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#FF4F6F" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FF1C43" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M110 -20 C210 90, 340 30, 540 120 L540 210 C340 100, 190 150, 70 -20 Z"
          fill="url(#mvRibbonGrad)"
        />
        <path
          d="M160 -20 C250 75, 380 45, 540 155"
          stroke="#FF1C43"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        <path
          d="M135 -20 C235 88, 365 55, 540 175"
          stroke="#FF1C43"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
      </svg>

      {/* Editorial Split Header */}
      <div data-mv-header>
        <p data-mv-eyebrow>
          <span aria-hidden data-mv-slash />
          Project Video
        </p>

        <div data-mv-header-grid>
          <h2 data-mv-title>
            The Motion
            <br />
            Story
            <span data-mv-title-sub>
              <span data-mv-of>of</span>
              <span data-mv-brand>
                {projectName}.
                <svg
                  aria-hidden
                  data-mv-underline
                  viewBox="0 0 240 14"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 10.5C62 3.5 162 2.5 238 8"
                    stroke="#FF1C43"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </span>
          </h2>

          <div data-mv-intro>
            <p>
              A visual collection of campaign films, menu highlights and brand
              stories crafted for {projectName}.
            </p>
          </div>
        </div>
      </div>

      {/* Featured Interactive Video Stage */}
      <div
        ref={stageRef}
        data-case-video
        data-mv-stage
        data-playing={isPlaying ? "true" : "false"}
      >
        <div data-mv-stage-inner>
          <video
            ref={videoRef}
            playsInline
            preload="none"
            poster={active.poster}
            muted={isMuted}
            aria-label={active.description}
            onClick={togglePlay}
            onPlay={() => {
              setIsPlaying(true);
              setHasStarted(true);
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          >
            <source src={active.src} type={videoMimeType(active.src)} />
          </video>

          {!hasStarted && active.poster ? (
            <Image
              src={active.poster}
              alt={active.description}
              fill
              sizes="(min-width: 1024px) 920px, 94vw"
              onClick={togglePlay}
              data-mv-poster
            />
          ) : null}

          <div aria-hidden data-mv-scrim />

          {/* Top-right FEATURED badge */}
          <div data-mv-badge>
            <span aria-hidden data-mv-dot />
            {activeIndex === 0
              ? "Featured"
              : `${padIndex(activeIndex)} / ${String(videos.length).padStart(2, "0")}`}
          </div>

          {/* Center Play Button */}
          {!isPlaying ? (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={`Play ${active.description}`}
              data-mv-play-center
            >
              <Play size={26} weight="fill" aria-hidden />
            </button>
          ) : null}

          {/* Bottom Control Bar */}
          <div data-mv-controls>
            <div data-mv-controls-row>
              <div data-mv-controls-meta>
                <span aria-hidden data-mv-slash="lg" />
                <div>
                  <p data-mv-controls-title>{active.description}</p>
                  <p data-mv-controls-sub>
                    {active.aspect === "portrait" ? "Social Reel" : "Motion Films"}
                    {active.badge ? ` · ${active.badge}` : ""}
                    {active.duration ? ` · ${active.duration}` : ""}
                  </p>
                </div>
              </div>

              <div data-mv-controls-actions>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause video" : "Play video"}
                  data-mv-icon-btn
                >
                  {isPlaying ? (
                    <Pause size={16} weight="fill" aria-hidden />
                  ) : (
                    <Play size={16} weight="fill" aria-hidden />
                  )}
                </button>
                <span data-mv-time>
                  {formatTime(currentTime)} /{" "}
                  {duration > 0
                    ? formatTime(duration)
                    : (active.duration ?? "0:00")}
                </span>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute video" : "Mute video"}
                  data-mv-icon-btn
                >
                  {isMuted ? (
                    <SpeakerSlash size={18} aria-hidden />
                  ) : (
                    <SpeakerHigh size={18} aria-hidden />
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Toggle fullscreen"
                  data-mv-icon-btn
                >
                  <CornersOut size={18} aria-hidden />
                </button>
              </div>
            </div>

            <div data-mv-scrub>
              <div data-mv-scrub-track>
                <div
                  data-mv-scrub-fill
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span
                aria-hidden
                data-mv-scrub-knob
                style={{ left: `${progress}%` }}
              />
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={progress}
                onChange={handleSeek}
                aria-label="Seek video"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ALL PROJECT VIDEOS Strip */}
      {otherItems.length > 0 ? (
        <div data-mv-strip>
          <div data-mv-strip-bar>
            <p data-mv-eyebrow>
              <span aria-hidden data-mv-slash />
              All Project Videos
            </p>

            <div data-mv-nav>
              <span data-mv-counter>
                {padIndex(activeIndex)} / {String(videos.length).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous video"
                data-mv-arrow="prev"
              >
                <CaretLeft size={15} weight="bold" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next video"
                data-mv-arrow="next"
              >
                <CaretRight size={15} weight="bold" aria-hidden />
              </button>
            </div>
          </div>

          <div
            data-mv-strip-grid
            data-has-playlist={playlistRows.length > 0 ? "true" : "false"}
          >
            {highlightCards.map(({ video, index }) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={video.src}
                  type="button"
                  onClick={() => selectVideo(index, true)}
                  aria-current={isActive ? "true" : undefined}
                  aria-label={`Play ${video.description}${video.duration ? ` (${video.duration})` : ""}`}
                  data-mv-card
                  data-active={isActive ? "true" : "false"}
                >
                  <div data-mv-card-media>
                    {video.poster ? (
                      <Image
                        src={video.poster}
                        alt={video.description}
                        fill
                        sizes="(min-width: 1024px) 300px, (min-width: 640px) 46vw, 94vw"
                      />
                    ) : null}

                    {video.duration ? (
                      <span data-mv-duration-pill>{video.duration}</span>
                    ) : null}

                    <span aria-hidden data-mv-play-sm>
                      <Play size={16} weight="fill" />
                    </span>
                  </div>

                  <div data-mv-card-caption>
                    <span data-mv-num>{padIndex(index)}</span>
                    <span data-mv-card-title>{video.description}</span>
                  </div>
                </button>
              );
            })}

            {playlistRows.length > 0 ? (
              <div data-mv-playlist>
                {playlistRows.map(({ video, index }) => {
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={video.src}
                      type="button"
                      onClick={() => selectVideo(index, true)}
                      aria-current={isActive ? "true" : undefined}
                      aria-label={`Play ${video.description}${video.duration ? ` (${video.duration})` : ""}`}
                      data-mv-row
                      data-active={isActive ? "true" : "false"}
                    >
                      <div data-mv-row-thumb>
                        {video.poster ? (
                          <Image
                            src={video.poster}
                            alt=""
                            fill
                            sizes="56px"
                          />
                        ) : null}
                      </div>
                      <span data-mv-num>{padIndex(index)}</span>
                      <span data-mv-row-title>{video.description}</span>
                      {video.duration ? (
                        <span data-mv-row-time>{video.duration}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
