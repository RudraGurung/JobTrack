export const LEAVE_MESSAGE = 'You have unsaved changes. Leave without saving?';

export const unsaved = {
  dirty: false,
};

export function confirmLeave() {
  if (!unsaved.dirty) {
    return true;
  }

  const confirmed = window.confirm(LEAVE_MESSAGE);
  if (!confirmed) {
    return false;
  }

  unsaved.dirty = false;
  return true;
}
