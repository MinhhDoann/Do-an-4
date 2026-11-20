export async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Không tải được lịch diễn. Vui lòng thử lại sau.");
  }
  return response.json();
}
