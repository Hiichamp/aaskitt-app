import { io, Socket } from 'socket.io-client';
import { SOCKET_URL } from '../constants/config';

let socket: Socket;

export const initSocket = (anonymousId: string) => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      auth: { anonymousId }
    });
  }
  return socket;
};

export const getSocket = () => socket;
