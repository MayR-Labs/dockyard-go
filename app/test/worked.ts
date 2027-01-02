/** In milliseconds of the processor, so that a busy computer doesn’t count */
export const worked = (): number => process.cpuUsage().user / 1000;
