/* Keep the selected part of the original and draw it on a new background locally. */
(() => {
  const dialog = document.getElementById('cutoutDialog');
  const canvas = document.getElementById('cutoutCanvas');
  const undo = document.getElementById('cutoutUndo');
  const clear = document.getElementById('cutoutClear');
  const accept = document.getElementById('cutoutAccept');
  const status = document.getElementById('cutoutStatus');
  const ctx = canvas.getContext('2d');
  let source, points = [], setSelection;

  function traceShape(context, vertices, width, height, x = 0, y = 0) {
    context.beginPath();
    for (const [i, point] of vertices.entries()) {
      const left = x + point[0] * width, top = y + point[1] * height;
      if (i === 0) context.moveTo(left, top);
      else context.lineTo(left, top);
    }
    context.closePath();
  }

  function area(vertices) {
    return Math.abs(vertices.reduce((sum, a, index) => {
      const b = vertices[(index + 1) % vertices.length];
      return sum + a[0] * b[1] - b[0] * a[1];
    }, 0)) / 2;
  }

  function paint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0);
    traceShape(ctx, points, canvas.width, canvas.height);
    ctx.fillStyle = '#f7eee444';
    if (points.length >= 3) ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff8e8';
    ctx.stroke();
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x * canvas.width, y * canvas.height, 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#852e44';
      ctx.fill();
      ctx.stroke();
    }
    undo.disabled = clear.disabled = !points.length;
    accept.disabled = points.length < 3 || area(points) < .005;
    status.textContent = points.length
      ? points.length + ' điểm đã đánh dấu. Chấm sát theo viền món và những phần cần giữ.'
      : 'Chấm các điểm theo viền món. Chọn đủ ít nhất 3 điểm để tạo vùng.';
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    if (points.length >= 60) return;
    points.push([(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]);
    paint();
  });
  undo.onclick = () => { points.pop(); paint(); };
  clear.onclick = () => { points = []; paint(); };
  accept.onclick = () => {
    if (accept.disabled) return;
    setSelection(points.map(point => [...point]));
    dialog.close();
  };
  document.getElementById('cutoutClose').onclick = () => dialog.close();

  window.dalgomCutout = {
    open(photo, saved, onSelect) {
      source = photo;
      points = (saved || []).map(point => [...point]);
      setSelection = onSelect;
      canvas.width = photo.width;
      canvas.height = photo.height;
      paint();
      dialog.showModal();
    },
    compose(photo, background, vertices) {
      const output = document.createElement('canvas');
      output.width = background.width;
      output.height = background.height;
      const context = output.getContext('2d');
      context.drawImage(background, 0, 0);
      const xs = vertices.map(p => p[0]), ys = vertices.map(p => p[1]);
      const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
      const width = (right - left) * photo.width, height = (bottom - top) * photo.height;
      const scale = Math.min(output.width * .78 / width, output.height * .73 / height);
      const renderedWidth = photo.width * scale, renderedHeight = photo.height * scale;
      const center = output.width / 2, base = output.height * .87;
      const x = center - ((left + right) / 2) * renderedWidth, y = base - bottom * renderedHeight;

      context.save();
      context.translate(center, base - output.height * .009);
      context.scale(1, .25);
      const radius = width * scale * .48;
      const fade = context.createRadialGradient(0, 0, 0, 0, 0, radius);
      fade.addColorStop(0, '#20130f47');
      fade.addColorStop(1, '#20130f00');
      context.fillStyle = fade;
      context.fillRect(-radius, -radius, radius * 2, radius * 2);
      context.restore();

      traceShape(context, vertices, renderedWidth, renderedHeight, x, y);
      context.clip();
      context.imageSmoothingQuality = 'high';
      context.drawImage(photo, x, y, renderedWidth, renderedHeight);
      return new Promise((resolve, reject) => output.toBlob(
        blob => blob ? resolve(blob) : reject(Error('Không xuất được ảnh đã ghép.')), 'image/png'
      ));
    },
  };
})();
