/* The opening scene uses the mockup and reader geometry. Once the cover opens,
   the book remains the reader itself — even with reduced motion enabled. */
class AtlasMotion {
  constructor(reader, photo) {
    this.reader = reader;
    this.photo = photo;
    this.book = reader.querySelector('.atlas');
    this.board = reader.querySelector('.board');
    this.leaves = reader.querySelector('.leaves');
    this.shade = reader.querySelector('.reader-shade');
    this.skip = reader.querySelector('#skip');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.desk = new Image();
    if (!this.reduced.matches) this.desk.src = '../assets/mockups/bancada-vol2.webp';

    const stop = () => this.finish();
    this.skip.addEventListener('click', stop);
    reader.addEventListener('close', () => {
      if (!reader.open) stop();
    });
    window.addEventListener('resize', stop);
    this.reduced.addEventListener('change', stop);
    document.addEventListener('visibilitychange', stop);
  }

  finish() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.reader.classList.remove('opening', 'turning');
    this.photo.classList.remove('lifted');
    this.photo.style.removeProperty('--shadow');
    this.book.style.transform = '';
    this.book.inert = false;
    this.board.style.transform = '';
    this.shade.style.opacity = '';
    this.reader.style.removeProperty('--controls');
    this.leaves.replaceChildren();
    if (this.reader.open && document.activeElement === this.skip) {
      this.reader.querySelector('#reader-close').focus({ preventScroll: true });
    }
    this.skip.hidden = true;
  }

  play(duration, draw) {
    this.running = true;
    const start = performance.now();
    const tick = now => {
      const t = Math.max(0, (now - start) / duration);
      if (t >= 1 || !this.reader.open) return this.finish();
      draw(t);
      this.frame = requestAnimationFrame(tick);
    };
    tick(start);
  }

  open(spreads) {
    if (this.reduced.matches || !this.desk.naturalWidth || !this.photo.querySelector('img').naturalWidth) return;
    const rect = this.photo.getBoundingClientRect();
    const target = this.book.getBoundingClientRect();
    const w = target.width, h = target.height;
    if (!w || !h || !rect.width) return;

    const side = Math.max(rect.width, rect.height);
    const top = rect.top + (rect.height - side) * (matchMedia('(max-width: 780px)').matches ? .2 : .5);
    const startX = rect.left + rect.width / 2 - 5 * side / 1254;
    const startY = top + 592.5 * side / 1254;
    const scaleX = side * 796 / (1254 * w);
    const scaleY = side * 1085 / (1254 * h);
    const endY = target.top + h / 2;
    const middle = this.reader.clientWidth / 2;
    const spread = Math.min(1, middle * .91 / w);
    const lift = Math.min(rect.height * .19, Math.max(16, top - .035 * side - 18));
    const samples = spreads.slice(1).map(pair => {
      const images = [pair.left, pair.right].map(src => {
        const image = new Image();
        image.src = src;
        return image;
      });
      return { pair, images };
    });
    let fan;
    this.reader.classList.add('opening');
    this.skip.hidden = false;
    this.book.inert = true;
    this.photo.classList.add('lifted');

    this.play(2550, t => {
      const rise = smooth(0, .32, t);
      const travel = smooth(.18, .66, t);
      const open = smooth(.39, .73, t);
      const focus = smooth(.79, 1, t);
      const float = Math.sin(Math.PI * smooth(0, .77, t));
      const scale = mix(spread, 1, focus);
      const sx = mix(scaleX, scale, travel) * (1 + .06 * float);
      const sy = mix(scaleY, scale, travel) * (1 + .06 * float);
      const x = mix(startX, middle, travel) - w * sx * (1 - open) / 2
        + (target.left - middle) * focus;
      const y = mix(startY - lift * rise, endY, travel);

      this.photo.style.setProperty('--shadow', 1 - .9 * rise);
      this.shade.style.opacity = smooth(.02, .48, t);
      this.reader.style.setProperty('--controls', smooth(.27, .42, t));
      this.book.style.transform = `translate3d(${x - target.left}px, ${y - endY}px, 0)
        perspective(${w * 4.5}px) scale3d(${sx}, ${sy}, ${sx})
        rotateZ(${-5 * float + 4 * Math.sin(Math.PI * open)}deg)
        rotateX(${-10 * float}deg) rotateY(${14 * float}deg)`;
      this.board.style.transform = `translateZ(${2 * (1 - open)}px) rotateY(${-180 * open}deg)`;
      if (t >= .53) {
        if (!fan) {
          const ready = samples.filter(({ images }) => images.every(img => img.complete && img.naturalWidth));
          fan = this.makeLeaves([spreads[0], ...ready.map(item => item.pair), spreads[0]], w, true);
        }
        fan(Math.min(1, (t - .53) / .42));
      }
    });
  }

  turn(spreads, backwards) {
    if (this.reduced.matches) return;
    const w = this.book.getBoundingClientRect().width;
    if (!w) return;
    this.reader.classList.add('turning');
    const fan = this.makeLeaves(spreads, w);
    this.play(780, t => fan(backwards ? 1 - t : t));
  }

  makeLeaves(spreads, width, opening = false) {
    const count = spreads.length - 1;
    const divisions = 14;
    const length = width * .964 / divisions;
    const sheets = [];
    const flatPage = side => {
      const page = document.createElement('div');
      page.className = 'rest-page ' + side;
      page.hidden = true;
      this.leaves.appendChild(page);
      let visible;
      return src => {
        if (src === visible) return;
        page.hidden = false;
        page.style.backgroundImage = `url("${src}")`;
        visible = src;
      };
    };
    const left = flatPage('left');
    const right = flatPage('right');
    for (let i = count - 1; i >= 0; i--) {
      const sheet = [];
      for (let j = 0; j < divisions; j++) {
        const part = document.createElement('i');
        part.hidden = true;
        part.style.width = (length + 1.35) + 'px';
        part.style.backgroundSize = `100% 100%, ${length * divisions}px 100%`;
        this.leaves.appendChild(part);
        sheet.push(part);
      }
      sheets[i] = sheet;
    }

    return time => {
      let firstUnturned = count;
      let lastTurned = 0;
      const duration = count === 1 ? 1 : .48;
      sheets.forEach((sheet, i) => {
        const start = count === 1 ? 0 : (1 - duration) * i / (count - 1);
        const p = smooth(start, start + duration, time);
        if (p === 0) firstUnturned = Math.min(firstUnturned, i);
        if (p === 1) lastTurned = i + 1;
        const hidden = p === 0 || p === 1;
        if (hidden !== sheet[0].hidden) sheet.forEach(part => { part.hidden = hidden; });
        if (hidden) return;
        const bend = Math.sin(Math.PI * p) * 1.28;
        const shade = edge => {
          const normal = Math.sin(p * Math.PI + bend * (.5 - edge / divisions));
          return `rgba(94, 56, 14, ${.32 * normal * normal})`;
        };
        let x = 0, z = 1 + (count - i) * .24;
        sheet.forEach((part, j) => {
          const angle = p * Math.PI + bend * (.5 - (j + .5) / divisions);
          const cos = Math.cos(angle), sin = Math.sin(angle);
          const reverse = cos < 0;
          const texture = reverse ? spreads[i + 1].left : spreads[i].right;
          const offset = reverse ? divisions - j - 1 : j;
          part.style.backgroundPosition = `0 0, ${-offset * length}px 0`;
          part.style.backgroundImage = `linear-gradient(${reverse ? 'to left' : 'to right'},
            ${shade(j)}, ${shade(j + 1)}), url("${texture}")`;
          part.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${-angle}rad)`
            + (reverse ? ' translateX(100%) scaleX(-1)' : '');
          x += length * cos;
          z += length * sin;
        });
      });
      if (!opening || lastTurned > 0) left(spreads[lastTurned].left);
      right(spreads[firstUnturned].right);
    };
  }
}

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function smooth(start, end, value) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
