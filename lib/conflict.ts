export function isolate(
  state: any,
  error: { message: string; code?: string },
  role: string,
) {
  if (
    error.message !== "Conflict de versiune sau acces revocat" &&
    !(
      error.code === "23505" &&
      error.message.includes("vehicles_school_id_slot_key")
    )
  )
    throw error;
  return [
    ...(state.conflicts || []),
    { role, at: Date.now(), batches: state.queue.slice() },
  ];
}
