// Video playback manager. Replaces video-mobil.js and adds off-screen pausing.
//
//  - Mobile (<768px): product/preview videos play while at least 35% visible,
//    pause otherwise (the original video-mobil.js behaviour).
//  - Every size: Webflow background videos that autoplay are paused while off
//    screen and resumed when they come back, so ten looping videos don't all
//    decode at once. (Panel videos in What's Inside on desktop are started by
//    the horizontal-scroll module; the cursor preview video by preview-follower.)
//  - Reduced motion: autoplaying background videos are paused; nothing
//    autoplays.

const MOBILE = '(max-width: 767px)';
const MOBILE_ITEMS = '.fc-v-holder, .preview-item__visual-img';
const MANAGED_ELSEWHERE = '.preview-follower, .fc-v, .preview-item-bv';

function prep(video) {
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
}
const play = (v) => v.play()?.catch(() => {});

export default {
  name: 'media',
  selector: 'video',

  init({ gsap, reducedMotion }) {
    const mm = gsap.matchMedia();

    // ---- Mobile: product/preview videos in view ----
    mm.add(MOBILE, () => {
      if (reducedMotion) return;
      const videoOf = (item) =>
        item.matches('.fc-v-holder')
          ? item.querySelector('.fc-v video')
          : item.querySelector('.preview-item-bv video');
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const v = videoOf(e.target);
            if (!v) continue;
            prep(v);
            if (e.isIntersecting) play(v);
            else v.pause();
          }
        },
        { threshold: 0.35 }
      );
      document.querySelectorAll(MOBILE_ITEMS).forEach((el) => io.observe(el));
      return () => {
        io.disconnect();
        document.querySelectorAll('.fc-v video, .preview-item-bv video').forEach((v) => v.pause());
      };
    });

    // ---- All sizes: autoplaying background videos off screen ----
    const bgVideos = [...document.querySelectorAll('video[autoplay]')].filter(
      (v) => !v.closest(MANAGED_ELSEWHERE)
    );
    if (reducedMotion) {
      bgVideos.forEach((v) => {
        v.pause();
        v.removeAttribute('autoplay');
      });
      return () => mm.revert();
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) play(e.target);
          else e.target.pause();
        }
      },
      { rootMargin: '200px 0px' }
    );
    bgVideos.forEach((v) => io.observe(v));

    return () => {
      io.disconnect();
      mm.revert();
    };
  }
};
