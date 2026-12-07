import Redis from 'ioredis';

interface MemoryCacheEntry {
  value: string;
  expiresAt: number;
}

class EhrCacheService {
  private redis: Redis | null = null;
  private redisReady = false;
  private memoryCache = new Map<string, MemoryCacheEntry>();
  private readonly maxMemoryEntries = 25000;
  public stats = { hits: 0, misses: 0, sets: 0, invalidations: 0, backend: 'memory' as 'redis' | 'memory' };

  constructor() {
    const redisUrl = (process.env.REDIS_URL || '').trim();
    const redisHost = (process.env.REDIS_HOST || '').trim();
    if (redisUrl || redisHost) {
      try {
        this.redis = redisUrl
          ? new Redis(redisUrl, {
              maxRetriesPerRequest: 2,
              enableOfflineQueue: false,
              lazyConnect: true,
              retryStrategy: (times) => (times > 3 ? null : Math.min(times * 250, 1500))
            })
          : new Redis({
              host: redisHost,
              port: Number(process.env.REDIS_PORT || 6379),
              password: process.env.REDIS_PASSWORD || undefined,
              maxRetriesPerRequest: 2,
              enableOfflineQueue: false,
              lazyConnect: true,
              retryStrategy: (times) => (times > 3 ? null : Math.min(times * 250, 1500))
            });

        this.redis.on('ready', () => {
          this.redisReady = true;
          this.stats.backend = 'redis';
        });
        this.redis.on('error', () => {
          this.redisReady = false;
          this.stats.backend = 'memory';
        });
        void this.redis.connect().catch(() => {
          this.redisReady = false;
          this.stats.backend = 'memory';
        });
      } catch {
        this.redis = null;
        this.redisReady = false;
      }
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (this.redis && this.redisReady) {
      try {
        const raw = await this.redis.get(key);
        if (raw) {
          this.stats.hits += 1;
          return JSON.parse(raw) as T;
        }
        this.stats.misses += 1;
        return null;
      } catch {
        // Fallback to memory cache
      }
    }

    const entry = this.memoryCache.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.memoryCache.delete(key);
      this.stats.misses += 1;
      return null;
    }
    this.stats.hits += 1;
    return JSON.parse(entry.value) as T;
  }

  async setJson(key: string, data: unknown, ttlSeconds = 120): Promise<void> {
    const serialized = JSON.stringify(data);
    this.stats.sets += 1;
    if (this.redis && this.redisReady) {
      try {
        await this.redis.set(key, serialized, 'EX', ttlSeconds);
        return;
      } catch {
        // Fallback to memory cache
      }
    }

    if (this.memoryCache.size >= this.maxMemoryEntries) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) this.memoryCache.delete(oldestKey);
    }
    this.memoryCache.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  }

  async invalidatePrefix(prefix: string): Promise<void> {
    this.stats.invalidations += 1;
    for (const k of Array.from(this.memoryCache.keys())) {
      if (k.startsWith(prefix)) this.memoryCache.delete(k);
    }
    if (this.redis && this.redisReady) {
      try {
        const keys = await this.redis.keys(`${prefix}*`);
        if (keys.length > 0) await this.redis.del(...keys);
      } catch {
        // ignore cache delete errors
      }
    }
  }

  getStatus() {
    return {
      backend: this.redisReady ? 'redis' : 'memory_lru',
      redisConnected: this.redisReady,
      memoryKeys: this.memoryCache.size,
      ...this.stats
    };
  }
}

export const ehrCache = new EhrCacheService();
