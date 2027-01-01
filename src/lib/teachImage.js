// 拾遗 · 讲题台图片读取（1.14 beta）
// 把教师选择的题目图片转成 dataURL，超长边缩到 1400px，避免本机数据库被大图撑爆。

export function readImageFile(file, { maxSide = 1400 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('未选择图片'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const image = new Image();
      image.onerror = () => resolve(dataUrl); // 无法解码时原样保存，不阻断录入
      image.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(image.width || 1, image.height || 1));
        if (scale >= 1) {
          resolve(dataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
