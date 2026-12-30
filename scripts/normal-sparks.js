    // A 240px tile spans even the widest 232px picker. A second identical
    // tile provides seamless wrapping. Only the enclosing mask changes size.
    const sparkTileWidth = 240;
    const sparkTileHeight = 24;
    const sparkBaseSeconds = 2.75;
    function normalSparkDrift(track) {
      for (const surface of track.children) {
        const context = surface.getContext('2d');
        context.clearRect(0, 0, surface.width, surface.height);
        context.fillStyle = '#fff';
        particleSeeds.forEach(([px, py], i) => {
          const phase = i * 2.39;
          const x = px * sparkTileWidth / 346;
          const y = (py + Math.cos(phase) * .55) * sparkTileHeight / 36;
          const radius = (i % 7 === 0 ? 2.1 : i % 4 === 0 ? 1.55 : 1.1) * sparkTileHeight / 36;
          context.globalAlpha = .62 + .26 * (.5 + .5 * Math.sin(phase * 1.1));
          context.beginPath();
          context.arc(x * 2, y * 2, radius * 2, 0, Math.PI * 2);
          context.fill();
        });
        context.globalAlpha = 1;
      }
      // Retiming animation-duration on each pointer movement resets the
      // compositor phase. Retain the animation and change its playback rate.
      let animation, lastSpeed;
      return speed => {
        if (speed === lastSpeed) return;
        lastSpeed = speed;
        if (!animation || animation.playState === 'idle') {
          animation = track.getAnimations?.().find(a => a.animationName === NS + '-sparkdrift');
        }
        if (animation?.updatePlaybackRate) {
          animation.updatePlaybackRate(speed * sparkBaseSeconds / sparkTileWidth);
        } else {
          const seconds = speed > .5 ? sparkTileWidth / speed : sparkBaseSeconds;
          track.style.setProperty('--' + NS + '-spark-duration', seconds.toFixed(3) + 's');
        }
      };
    }
