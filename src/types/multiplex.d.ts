declare module 'multiplex' {
  import { Duplex } from 'stream';

  interface MultiplexOptions {
    limit?: number;
    binaryName?: boolean;
    chunked?: boolean;
    halfOpen?: boolean;
    lazy?: boolean;
  }

  interface Channel extends Duplex {
    name: string | Buffer;
    channel: number;
    initiator: boolean;
    chunked: boolean;
    halfOpen: boolean;
    destroyed: boolean;
    finalized: boolean;

    open(channel: number, initiator: boolean): void;
    on(event: 'open', listener: () => void): this;
    once(event: 'open', listener: () => void): this;
    on(event: 'finalize', listener: () => void): this;
    once(event: 'finalize', listener: () => void): this;
    on(event: 'close', listener: () => void): this;
    once(event: 'close', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
    once(event: 'error', listener: (err: Error) => void): this;
    on(event: string | symbol, listener: (...args: any[]) => void): this;
    once(event: string | symbol, listener: (...args: any[]) => void): this;
  }

  interface Multiplex extends Duplex {
    destroyed: boolean;
    limit: number;

    createStream(name?: string | Buffer | number, opts?: MultiplexOptions): Channel;
    receiveStream(name: string | Buffer | number, opts?: MultiplexOptions): Channel;
    createSharedStream(name: string | Buffer | number, opts?: MultiplexOptions): Duplex;
    finalize(): void;

    on(event: 'stream', listener: (stream: Channel, name: string | Buffer) => void): this;
    once(event: 'stream', listener: (stream: Channel, name: string | Buffer) => void): this;
    on(event: 'close', listener: () => void): this;
    once(event: 'close', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
    once(event: 'error', listener: (err: Error) => void): this;
    on(event: string | symbol, listener: (...args: any[]) => void): this;
    once(event: string | symbol, listener: (...args: any[]) => void): this;
  }

  interface MultiplexFactory {
    (opts?: MultiplexOptions, onchannel?: (stream: Channel, name: string | Buffer) => void): Multiplex;
    (onchannel: (stream: Channel, name: string | Buffer) => void): Multiplex;
    new(opts?: MultiplexOptions, onchannel?: (stream: Channel, name: string | Buffer) => void): Multiplex;
    new(onchannel: (stream: Channel, name: string | Buffer) => void): Multiplex;
  }

  const multiplex: MultiplexFactory;
  export default multiplex;
}
