// The page that rings while no window is open. See main/bell.ts
import { ring } from './sounds.ts';

window.dockyard.onRing((x) => ring(x.sound, x.volume));
