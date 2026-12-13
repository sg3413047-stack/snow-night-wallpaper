/* Minimal SpineKit: the handful of spine-webgl helpers the wallpaper needs.
   Loaded after vendor/spine-webgl-4.2.js (window.spine). */
(() => {
  'use strict';
  const K = {};

  K.loadScript = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => { script.remove(); reject(new Error('脚本加载超时')); }, 20000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('脚本加载失败 ' + src)); };
    script.src = src;
    document.head.appendChild(script);
  });

  // file:// pages report status 0 on success, so treat it as success here.
  K.request = (url, type) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = type;
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 0) resolve(xhr.response);
      else reject(new Error('读取失败 HTTP ' + xhr.status + ' · ' + url));
    };
    xhr.onerror = () => reject(new Error('读取失败 · ' + url));
    xhr.send();
  });

  K.fetchJSON = async url => JSON.parse(await K.request(url, 'text'));

  const imageFromBlob = (blob, url) => new Promise((resolve, reject) => {
    const objectURL = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(objectURL); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(objectURL); reject(new Error('贴图无法解码 · ' + url)); };
    image.src = objectURL;
  });

  K.createGL = (canvas, ns) => {
    try {
      const sp = ns || window.spine;
      if (!sp) return null;
      const attributes = { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true };
      const raw = canvas.getContext('webgl', attributes) || canvas.getContext('experimental-webgl', attributes);
      if (!raw) return null;
      if (sp.GLTexture) sp.GLTexture.DISABLE_UNPACK_PREMULTIPLIED_ALPHA_WEBGL = true;
      const mgl = new sp.ManagedWebGLRenderingContext(raw);
      const renderer = new sp.SceneRenderer(canvas, mgl);
      return { mgl, renderer };
    } catch (error) {
      console.error(error);
      return null;
    }
  };

  K.resizeCanvas = (canvas, renderer) => {
    const dpr = window.__wpRenderDprCap || Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (renderer) {
      try { renderer.resize(window.spine.ResizeMode ? window.spine.ResizeMode.Expand : undefined); } catch {}
    }
  };

  K.syncRendererSize = (canvas, mgl, renderer) => {
    const raw = (mgl && mgl.gl) || mgl;
    if (raw && raw.viewport) raw.viewport(0, 0, canvas.width, canvas.height);
    if (renderer && renderer.camera && renderer.camera.setViewport) {
      renderer.camera.setViewport(canvas.width, canvas.height);
      renderer.camera.update();
    }
  };

  // Solve constraints in authored coordinates, then apply the viewer transform.
  K.updateWorldTransform = (skeleton, physics) => {
    const { x, y, scaleX, scaleY } = skeleton;
    const version = String(skeleton.data?.version || '').match(/^\d+\.\d+/)?.[0];
    const step = physics ?? K.spineNS?.[version]?.Physics?.update;
    try {
      skeleton.x = skeleton.y = 0;
      skeleton.scaleX = skeleton.scaleY = 1;
      // Spine 只在骨架/skin 变化时重建 updateCache；如果某个骨骼后来才被激活，
      // 它会一直不在缓存里，下面的缩放会把它的世界坐标反复放大（坐标越跑越大）。
      // 每帧重建一次，保证所有当前激活的骨骼都会被重新计算。
      if (typeof skeleton.updateCache === 'function') skeleton.updateCache();
      skeleton.updateWorldTransform(step);
    } finally {
      skeleton.x = x; skeleton.y = y;
      skeleton.scaleX = scaleX; skeleton.scaleY = scaleY;
    }
    for (const bone of skeleton.bones) {
      if (!bone.active) continue;
      bone.a *= scaleX; bone.b *= scaleX;
      bone.c *= scaleY; bone.d *= scaleY;
      bone.worldX = bone.worldX * scaleX + x;
      bone.worldY = bone.worldY * scaleY + y;
    }
  };

  const SCRATCH = new Float32Array(400000);
  K.measureBounds = (skeleton, ns = window.spine) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const slot of skeleton.slots) {
      const attachment = slot.attachment;
      if (!attachment || !slot.bone.active || slot.color.a <= 0.001) continue;
      let count = 0;
      if (attachment instanceof ns.RegionAttachment) {
        count = 8;
        attachment.computeWorldVertices('sequence' in attachment ? slot : slot.bone, SCRATCH, 0, 2);
      } else if (attachment instanceof ns.MeshAttachment) {
        count = attachment.worldVerticesLength;
        if (count > 0 && count < SCRATCH.length) attachment.computeWorldVertices(slot, 0, count, SCRATCH, 0, 2);
      } else continue;
      for (let i = 0; i < count; i += 2) {
        const x = SCRATCH[i], y = SCRATCH[i + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    return isFinite(minX) ? { minX, minY, maxX, maxY } : null;
  };

  // Extracted pages can be resampled; region UVs must follow the decoded size.
  const fitPage = (atlas, page, image) => {
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!page.width || !page.height || !width || !height) return;
    if (page.width === width && page.height === height) return;
    const scaleX = width / page.width, scaleY = height / page.height;
    for (const region of atlas.regions) {
      if (region.page !== page) continue;
      const rotated = region.degrees === 90 || region.degrees === 270;
      const localX = rotated ? scaleY : scaleX, localY = rotated ? scaleX : scaleY;
      region.x *= scaleX;
      region.y *= scaleY;
      region.width *= localX;
      region.height *= localY;
      region.offsetX *= localX;
      region.offsetY *= localY;
      region.originalWidth *= localX;
      region.originalHeight *= localY;
      region.u2 = (region.x + (rotated ? region.height : region.width)) / width;
      region.v2 = (region.y + (rotated ? region.width : region.height)) / height;
    }
    page.width = width;
    page.height = height;
  };

  K.disposeAtlas = atlas => {
    if (!atlas) return;
    for (const page of atlas.pages || []) {
      if (page.texture) { try { page.texture.dispose(); } catch {} page.texture = null; }
    }
  };

  // Atlas + binary skeleton + every page texture, all read as blobs so file://
  // images stay same-origin and can be uploaded to WebGL.
  K.loadSpineFiles = async (sp, gl, { atlasURL, skeletonURL, onProgress }) => {
    let atlas = null;
    try {
      onProgress?.('正在读取骨骼与图集');
      const [text, buffer] = await Promise.all([
        K.request(atlasURL, 'text'),
        K.request(skeletonURL, 'arraybuffer'),
      ]);
      atlas = new sp.TextureAtlas(text);
      let done = 0;
      const pages = [...atlas.pages];
      const worker = async () => {
        while (pages.length) {
          const page = pages.shift();
          const url = new URL(page.name, new URL(atlasURL, location.href)).href;
          const blob = await K.request(url, 'blob');
          const image = await imageFromBlob(blob, url);
          fitPage(atlas, page, image);
          const texture = new sp.GLTexture(gl, image);
          page.texture = texture;
          page.setTexture(texture);
          onProgress?.('正在读取贴图 ' + (++done) + '/' + atlas.pages.length);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      return { atlas, bytes: new Uint8Array(buffer) };
    } catch (error) {
      K.disposeAtlas(atlas);
      throw error;
    }
  };

  window.SpineKit = K;
})();
