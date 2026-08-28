import { Response } from 'express';
import { TokenPayload } from '../security/auth';

interface ClientConnection {
  id: string;
  userId: string;
  role: 'ADMIN' | 'MEMBER';
  res: Response;
  connectedAt: number;
}

class RealtimeEventManager {
  private clients: Map<string, ClientConnection> = new Map();

  constructor() {
    // Send heartbeat every 25 seconds to keep SSE connection alive
    setInterval(() => {
      this.broadcast('ping', { timestamp: Date.now() });
    }, 25000);
  }

  // Register new client connection
  public registerClient(id: string, user: TokenPayload, res: Response): void {
    // Set SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res.write(`event: connected\ndata: ${JSON.stringify({ message: 'Realtime SSE Channel Connected', userId: user.userId })}\n\n`);

    const client: ClientConnection = {
      id,
      userId: user.userId,
      role: user.role,
      res,
      connectedAt: Date.now(),
    };

    this.clients.set(id, client);

    res.on('close', () => {
      this.clients.delete(id);
    });
  }

  // Broadcast event to all connected clients or scoped users
  public broadcast(
    eventType: 'TASK_CREATED' | 'TASK_UPDATED' | 'TASK_DELETED' | 'REMINDER_SENT' | 'NOTIFICATION_NEW' | 'USER_UPDATED' | 'DATABASE_SYNC' | 'ping',
    data: any,
    targetUserIds?: string[]
  ): void {
    const payload = JSON.stringify({
      type: eventType,
      data,
      timestamp: new Date().toISOString(),
    });

    this.clients.forEach((client) => {
      // If targetUserIds specified, check if client is in targets or is ADMIN
      if (targetUserIds && targetUserIds.length > 0) {
        const isTarget = targetUserIds.includes(client.userId);
        const isAdmin = client.role === 'ADMIN';
        if (!isTarget && !isAdmin) {
          return;
        }
      }

      try {
        client.res.write(`event: ${eventType}\ndata: ${payload}\n\n`);
      } catch (err) {
        this.clients.delete(client.id);
      }
    });
  }

  public getConnectedCount(): number {
    return this.clients.size;
  }
}

export const realtimeManager = new RealtimeEventManager();
