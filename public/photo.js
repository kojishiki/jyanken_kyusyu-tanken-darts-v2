// 写真の縮小は、この完成済みの部品をコピーして使います。
// 学習用：最大640pxのJPEGに変え、Firestoreに入れられる小さな文字列にします。
// 元の大きな画像は保存しません。本格運用の写真保存はStorageへ移行します。
export async function smallPhoto(file) {
  if (!file) return "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("JPEG・PNG・WebPの写真を選んでください。");
  }
  if (file.size > 10 * 1024 * 1024) throw new Error("10MB以下の写真を選んでください。");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", .6);
    if (result.length > 140000) throw new Error("写真がまだ大きいため、別の写真か小さく切り取った写真を選んでください。");
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
