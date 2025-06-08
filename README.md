# Feature Flag Platform

A comprehensive, production-ready Feature Flag Platform built with Node.js, TypeScript, and Express. This platform provides complete feature flag management with rollout rules, user segments, environment controls, and audit logging.

## Features

- **Feature Flags**: Create, update, archive, and delete feature flags
- **Rollout Rules**: Multiple strategies for controlling feature rollout
  - All/None (simple on/off)
  - Percentage-based rollout (gradual rollout)
  - Segment-based rollout (target specific user groups)
  - Whitelist/Blacklist (explicit user control)
- **Environment Controls**: Separate configurations for development, staging, and production
- **User Segments**: Define user groups with flexible conditions
- **Audit Logging**: Complete history of all changes
- **REST API**: Full-featured API for programmatic access
- **HTML Dashboard**: Interactive UI for managing flags
- **Comprehensive Tests**: Unit and integration tests

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Feature Flag Platform                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐    │
│  │   Dashboard  │────▶│   REST API   │────▶│   Services   │    │
│  │  (HTML/JS)   │     │   (Express)  │     │              │    │
│  └──────────────┘     └──────────────┘     └──────────────┘    │
│                                                    │             │
│                                                    ▼             │
│                                          ┌──────────────┐       │
│                                          │  Data Store  │       │
│                                          │  (In-Memory) │       │
│                                          └──────────────┘       │
│                                                                  │
│  Components:                                                     │
│  ├── FlagService - Flag CRUD operations                         │
│  ├── SegmentService - User segment management                   │
│  ├── AuditService - Change history tracking                     │
│  └── EvaluationEngine - Runtime flag evaluation                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Project Structure

```
feature-flags/
├── src/
│   ├── __tests__/           # Test files
│   │   ├── api.test.ts      # API integration tests
│   │   ├── evaluation.test.ts # Evaluation logic tests
│   │   └── services.test.ts # Service unit tests
│   ├── middleware/          # Express middleware
│   │   ├── error.ts         # Error handling
│   │   └── index.ts
│   ├── models/              # Data layer
│   │   └── store.ts         # In-memory data store
│   ├── public/              # Static dashboard
│   │   └── index.html       # Single-page dashboard
│   ├── routes/              # API routes
│   │   ├── audit.ts         # Audit log endpoints
│   │   ├── flags.ts         # Flag endpoints
│   │   ├── index.ts
│   │   └── segments.ts      # Segment endpoints
│   ├── services/            # Business logic
│   │   ├── audit.ts         # Audit service
│   │   ├── evaluation.ts    # Flag evaluation engine
│   │   ├── flags.ts         # Flag management service
│   │   ├── index.ts
│   │   └── segments.ts      # Segment management service
│   ├── types/               # TypeScript types
│   │   └── index.ts         # All type definitions
│   └── server.ts            # Main server entry point
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Navigate to project directory
cd feature-flags

# Install dependencies
npm install

# Start development server
npm run dev
```

The server will start on `http://localhost:3000`

### Available Scripts

```bash
npm run dev          # Start development server with hot reload
npm run build        # Build for production
npm start            # Start production server
npm test             # Run all tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
npm run lint         # Lint and fix code
```

## API Documentation

### Base URL

```
http://localhost:3000/api
```

### Authentication

The API uses a simple actor header for identifying who makes changes:

```http
X-Actor: user@example.com
```

### Feature Flags

#### List All Flags

```http
GET /api/flags
```

Query Parameters:
- `limit` (number, default: 50) - Number of results per page
- `offset` (number, default: 0) - Number of results to skip
- `includeArchived` (boolean) - Include archived flags

Response:
```json
{
  "data": [
    {
      "id": "uuid",
      "key": "my-feature",
      "name": "My Feature",
      "description": "Description",
      "tags": ["frontend"],
      "environments": {
        "development": { "enabled": true, "rolloutRule": {...} },
        "staging": { "enabled": false, "rolloutRule": {...} },
        "production": { "enabled": false, "rolloutRule": {...} }
      },
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "createdBy": "admin",
      "archived": false
    }
  ],
  "total": 1,
  "limit": 50,
  "offset": 0,
  "hasMore": false
}
```

#### Get Flag by ID

```http
GET /api/flags/:id
```

#### Get Flag by Key

```http
GET /api/flags/key/:key
```

#### Create Flag

```http
POST /api/flags
Content-Type: application/json
X-Actor: admin@example.com

{
  "key": "new-feature",
  "name": "New Feature",
  "description": "A new feature flag",
  "tags": ["frontend", "experiment"],
  "environments": {
    "development": {
      "enabled": true,
      "rolloutRule": { "strategy": "all" }
    }
  }
}
```

#### Update Flag

```http
PUT /api/flags/:id
Content-Type: application/json
X-Actor: admin@example.com

{
  "name": "Updated Name",
  "description": "Updated description",
  "tags": ["updated"]
}
```

#### Delete Flag

```http
DELETE /api/flags/:id
X-Actor: admin@example.com
```

#### Archive Flag

```http
POST /api/flags/:id/archive
X-Actor: admin@example.com
```

#### Restore Flag

```http
POST /api/flags/:id/restore
X-Actor: admin@example.com
```

### Environment Controls

#### Enable Environment

```http
POST /api/flags/:id/environments/:env/enable
X-Actor: admin@example.com
```

#### Disable Environment

```http
POST /api/flags/:id/environments/:env/disable
X-Actor: admin@example.com
```

### Rollout Rules

#### Update Rollout Rule

```http
PUT /api/flags/:id/environments/:env/rollout
Content-Type: application/json
X-Actor: admin@example.com

{
  "strategy": "percentage",
  "percentage": 50
}
```

**Rollout Strategies:**

```json
// All users
{ "strategy": "all" }

// No users
{ "strategy": "none" }

// Percentage-based
{
  "strategy": "percentage",
  "percentage": 50
}

// Segment-based
{
  "strategy": "segment",
  "segmentIds": ["segment-uuid-1", "segment-uuid-2"]
}

// With whitelist/blacklist
{
  "strategy": "percentage",
  "percentage": 50,
  "whitelist": ["vip-user-1", "vip-user-2"],
  "blacklist": ["blocked-user-1"]
}
```

### Flag Evaluation

#### Evaluate Single Flag

```http
POST /api/flags/evaluate
Content-Type: application/json

{
  "flagKey": "my-feature",
  "context": {
    "environment": "production",
    "userId": "user-123",
    "userEmail": "user@example.com",
    "userAttributes": {
      "plan": "premium",
      "betaTester": true
    }
  }
}
```

Response:
```json
{
  "flagKey": "my-feature",
  "enabled": true,
  "reason": "User matches segment: Premium Users",
  "environment": "production",
  "evaluatedAt": "2024-01-01T00:00:00.000Z"
}
```

#### Batch Evaluate Flags

```http
POST /api/flags/evaluate/batch
Content-Type: application/json

{
  "flagKeys": ["feature-1", "feature-2", "feature-3"],
  "context": {
    "environment": "production",
    "userId": "user-123",
    "userAttributes": { "plan": "free" }
  }
}
```

Response:
```json
{
  "feature-1": { "enabled": true, "reason": "..." },
  "feature-2": { "enabled": false, "reason": "..." },
  "feature-3": { "enabled": false, "reason": "..." }
}
```

### Segments

#### List Segments

```http
GET /api/segments
```

#### Create Segment

```http
POST /api/segments
Content-Type: application/json
X-Actor: admin@example.com

{
  "name": "Premium Users",
  "description": "Users with premium subscription",
  "conditions": [
    { "field": "userAttributes.plan", "operator": "eq", "value": "premium" }
  ]
}
```

**Condition Operators:**
- `eq` - Equals
- `neq` - Not equals
- `contains` - String contains
- `gt` - Greater than
- `lt` - Less than
- `gte` - Greater than or equal
- `lte` - Less than or equal
- `in` - Value in array
- `regex` - Matches regex pattern

**Field Paths:**
- `userId` - User identifier
- `userEmail` - User email
- `userAttributes.*` - Custom user attributes

#### Update Segment

```http
PUT /api/segments/:id
Content-Type: application/json
X-Actor: admin@example.com

{
  "name": "Updated Name",
  "conditions": [...]
}
```

#### Delete Segment

```http
DELETE /api/segments/:id
X-Actor: admin@example.com
```

### Audit Log

#### Query Audit Logs

```http
GET /api/audit?action=flag.created&actor=admin&limit=50
```

Query Parameters:
- `action` - Filter by action type
- `actor` - Filter by actor
- `resourceType` - Filter by resource type (flag, segment, environment)
- `resourceId` - Filter by resource ID
- `startDate` - Filter from date (ISO 8601)
- `endDate` - Filter to date (ISO 8601)
- `limit` - Results per page
- `offset` - Results to skip

**Audit Actions:**
- `flag.created` - Flag was created
- `flag.updated` - Flag was updated
- `flag.deleted` - Flag was deleted
- `flag.archived` - Flag was archived
- `flag.restored` - Flag was restored
- `environment.enabled` - Environment was enabled
- `environment.disabled` - Environment was disabled
- `rollout.updated` - Rollout rule was updated
- `segment.created` - Segment was created
- `segment.updated` - Segment was updated
- `segment.deleted` - Segment was deleted

#### Get Flag History

```http
GET /api/audit/flag/:id
```

#### Get Recent Activity

```http
GET /api/audit/recent
```

## Usage Examples

### Gradual Rollout

```bash
# 1. Create a new feature flag
curl -X POST http://localhost:3000/api/flags \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{
    "key": "new-dashboard",
    "name": "New Dashboard",
    "description": "Redesigned dashboard experience"
  }'

# 2. Enable in development for testing
curl -X POST http://localhost:3000/api/flags/{id}/environments/development/enable \
  -H "X-Actor: admin@example.com"

# 3. Enable in staging with 10% rollout
curl -X POST http://localhost:3000/api/flags/{id}/environments/staging/enable \
  -H "X-Actor: admin@example.com"

curl -X PUT http://localhost:3000/api/flags/{id}/environments/staging/rollout \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{"strategy": "percentage", "percentage": 10}'

# 4. Gradually increase to 50%
curl -X PUT http://localhost:3000/api/flags/{id}/environments/staging/rollout \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{"strategy": "percentage", "percentage": 50}'

# 5. Full rollout in production
curl -X POST http://localhost:3000/api/flags/{id}/environments/production/enable \
  -H "X-Actor: admin@example.com"

curl -X PUT http://localhost:3000/api/flags/{id}/environments/production/rollout \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{"strategy": "all"}'
```

### Segment-Based Rollout

```bash
# 1. Create a segment for beta testers
curl -X POST http://localhost:3000/api/segments \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{
    "name": "Beta Testers",
    "description": "Users who opted into beta",
    "conditions": [
      {"field": "userAttributes.betaTester", "operator": "eq", "value": true}
    ]
  }'

# 2. Use the segment for rollout
curl -X PUT http://localhost:3000/api/flags/{id}/environments/production/rollout \
  -H "Content-Type: application/json" \
  -H "X-Actor: admin@example.com" \
  -d '{
    "strategy": "segment",
    "segmentIds": ["{segment-id}"]
  }'
```

### Client-Side Evaluation

```javascript
// In your application
async function isFeatureEnabled(flagKey, userId, userAttributes = {}) {
  const response = await fetch('http://localhost:3000/api/flags/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      flagKey,
      context: {
        environment: 'production',
        userId,
        userAttributes
      }
    })
  });

  const result = await response.json();
  return result.enabled;
}

// Usage
if (await isFeatureEnabled('new-dashboard', 'user-123', { plan: 'premium' })) {
  // Show new dashboard
}
```

## Testing

The project includes comprehensive tests covering:

- **Evaluation Engine**: All rollout strategies, segment conditions, edge cases
- **Services**: Flag service, segment service, audit service
- **API Endpoints**: All REST endpoints with various scenarios

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode for development
npm run test:watch
```

## Production Considerations

### Database Integration

Replace the in-memory store with a persistent database:

```typescript
// Example: PostgreSQL with Prisma
// 1. Define schema in prisma/schema.prisma
// 2. Replace store.ts with database calls
// 3. Add connection pooling and transactions
```

### Authentication

Add proper authentication middleware:

```typescript
// Example: JWT authentication
app.use('/api', authenticateJWT, apiRoutes);
```

### Rate Limiting

Protect evaluation endpoints:

```typescript
import rateLimit from 'express-rate-limit';

const evalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000
});

app.use('/api/flags/evaluate', evalLimiter);
```

### Caching

Cache flag configurations for performance:

```typescript
// Example: Redis caching
async function getFlagWithCache(key: string) {
  const cached = await redis.get(`flag:${key}`);
  if (cached) return JSON.parse(cached);

  const flag = await getFlagByKey(key);
  await redis.set(`flag:${key}`, JSON.stringify(flag), 'EX', 60);
  return flag;
}
```

### Monitoring

Add observability:

```typescript
// Example: Prometheus metrics
import client from 'prom-client';

const evaluationCounter = new client.Counter({
  name: 'flag_evaluations_total',
  help: 'Total flag evaluations',
  labelNames: ['flag_key', 'environment', 'result']
});
```

## License

MIT
