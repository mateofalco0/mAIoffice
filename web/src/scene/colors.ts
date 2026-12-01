// The office is the only colourful thing on the page, so its colours live in one place.
export const COLORS = {
  floor: "#5f8a87",
  floorAlt: "#5a8481",
  // Each room has its own floor, so the four corners can be told apart at a glance.
  roomFloors: ["#587f9a", "#6a8a73", "#8a8467", "#8a7f8c"],
  roomFloorsAlt: ["#537893", "#65846e", "#847e61", "#847986"],
  partition: "#3d4a55",
  wall: "#e6d9bd",
  wallShadow: "#c9b894",
  window: "#a9dcf2",
  windowFrame: "#7b8fa0",
  doorFrame: "#5b432d",
  doorLeaf: "#8a6a49",
  doorKnob: "#e8d28a",
  deskTop: "#bb844d",
  deskFront: "#8d5f35",
  mug: "#e8e2d0",
  monitorFrame: "#262b36",
  screenOff: "#3a4658",
  screenWorking: "#7ef0c9",
  screenWorkingAlt: "#4fd0a4",
  // Amber is kept for one meaning across the whole page: someone is waiting for the user.
  screenWaiting: "#ffb347",
  plantPot: "#a45a38",
  plantLeaf: "#4a9a5b",
  namePlate: "#10151f",
  nameText: "#f2ead8",
} as const;
