type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LogContext = Record<string, unknown>;

function writeLog(level: LogLevel, message: string, context?: LogContext): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context ? { context } : {}),
  };

  const output = JSON.stringify(entry);
  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  debug: (message: string, context?: LogContext): void => writeLog('debug', message, context),
  info: (message: string, context?: LogContext): void => writeLog('info', message, context),
  warn: (message: string, context?: LogContext): void => writeLog('warn', message, context),
  error: (message: string, context?: LogContext): void => writeLog('error', message, context),
};
