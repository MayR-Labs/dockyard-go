// A file from a stranger may be made to take for ever, so it is read in a thread of its own that can be stopped
import { parentPort, workerData } from 'node:worker_threads';
import { read } from './read.ts';

parentPort!.postMessage(read(workerData.format, workerData.text));
