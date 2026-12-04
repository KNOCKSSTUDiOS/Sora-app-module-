export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  scope: string;
  message: string;
  meta?: Record<string, unknown>;
}

export type LogSink = (entry: LogEntry) => void;

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export function createLogger(scope: string, sink?: LogSink): Logger {
  const emit = (level: LogLevel, message: string, meta?: Record<string, unknown>) => {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      scope,
      message,
      meta,
    };

    if (sink) {
      sink(entry);
    }

    const prefix = `[${entry.timestamp.slice(11, 19)}] [${level.toUpperCase()}] [${scope}]`;
    if (level === 'error') {
      console.error(prefix, message, meta ?? '');
    } else if (level === 'warn') {
      console.warn(prefix, message, meta ?? '');
    } else if (level === 'info') {
      console.info(prefix, message, meta ?? '');
    }
  };

  return {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta),
  };
}
