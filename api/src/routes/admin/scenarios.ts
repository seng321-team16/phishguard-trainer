import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { UnauthorizedError } from '../../errors/index.js';
import { requireRole } from '../../middleware/requireRole.js';
import { createAuditEventRepository } from '../../repositories/auditEventRepository.js';
import { createScenarioRepository } from '../../repositories/scenarioRepository.js';
import {
  createScenarioService,
  DEFAULT_LIMIT,
  type ScenarioInputDto,
  type ScenarioService,
} from '../../services/scenarioService.js';
import { asyncHandler } from '../../utils/async-handler.js';

/**
 * A paging value of the query string. The contract validator has already checked it (whole
 * number inside the range); it is a number after coercion or still the text of the query.
 */
function pagingValue(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

/**
 * The five scenario operations of the admin (`/admin/scenarios`), all behind
 * `requireRole('admin')`.
 *
 * Mount it after the admin router (`../admin.ts`), which verifies the token for every path
 * under `/admin`. The role check is repeated here on purpose: mounted alone, without the
 * authentication in front, every route answers 401 instead of being open (fails closed).
 *
 * The contract validator runs before these handlers: path ids are UUIDs and bodies match
 * `ScenarioInput` (required fields, lengths, at most five links, known indicator codes, no
 * unknown properties), otherwise the request has already ended with 400 (AC-14.5).
 */
export function createAdminScenariosRouter(scenarioService: ScenarioService): Router {
  const router = Router();

  router.use('/admin/scenarios', requireRole('admin'));

  // operationId `adminListScenarios`
  router.get(
    '/admin/scenarios',
    asyncHandler(async (req, res) => {
      const page = await scenarioService.listScenarios({
        limit: pagingValue(req.query.limit, DEFAULT_LIMIT),
        offset: pagingValue(req.query.offset, 0),
      });
      res.status(200).json(page);
    }),
  );

  // operationId `adminCreateScenario`
  router.post(
    '/admin/scenarios',
    asyncHandler(async (req, res) => {
      if (!req.user) throw new UnauthorizedError();
      // The creator is the admin of the verified token, never a value of the request.
      const scenario = await scenarioService.createScenario(
        req.user.id,
        req.body as ScenarioInputDto,
      );
      res.status(201).json(scenario);
    }),
  );

  // operationId `adminGetScenario`
  router.get(
    '/admin/scenarios/:scenarioId',
    asyncHandler(async (req, res) => {
      const scenario = await scenarioService.getScenario(String(req.params.scenarioId));
      res.status(200).json(scenario);
    }),
  );

  // operationId `adminUpdateScenario`
  router.put(
    '/admin/scenarios/:scenarioId',
    asyncHandler(async (req, res) => {
      if (!req.user) throw new UnauthorizedError();
      // The actor of the audit event is the admin of the verified token.
      const scenario = await scenarioService.updateScenario(
        req.user.id,
        String(req.params.scenarioId),
        req.body as ScenarioInputDto,
      );
      res.status(200).json(scenario);
    }),
  );

  // operationId `adminDeleteScenario` – a soft delete, see the service.
  router.delete(
    '/admin/scenarios/:scenarioId',
    asyncHandler(async (req, res) => {
      if (!req.user) throw new UnauthorizedError();
      await scenarioService.deleteScenario(req.user.id, String(req.params.scenarioId));
      res.status(204).end();
    }),
  );

  return router;
}

let defaultService: ScenarioService | undefined;

/**
 * The scenario service on the real database. It is built on the first request, so importing
 * the routes opens no database connection.
 */
function getDefaultService(): ScenarioService {
  if (defaultService === undefined) {
    const prisma = new PrismaClient();
    defaultService = createScenarioService({
      scenarios: createScenarioRepository(prisma),
      auditEvents: createAuditEventRepository(prisma),
      // An interactive transaction: the repositories handed to the service write through the
      // transaction client, so the scenario change and its audit event commit together (D-06).
      transaction: (work) =>
        prisma.$transaction((tx) =>
          work({
            scenarios: createScenarioRepository(tx),
            auditEvents: createAuditEventRepository(tx),
          }),
        ),
    });
  }
  return defaultService;
}

/** The scenario service of the running API. */
export const defaultScenarioService: ScenarioService = {
  listScenarios: (page) => getDefaultService().listScenarios(page),
  createScenario: (adminId, input) => getDefaultService().createScenario(adminId, input),
  getScenario: (scenarioId) => getDefaultService().getScenario(scenarioId),
  updateScenario: (adminId, scenarioId, input) =>
    getDefaultService().updateScenario(adminId, scenarioId, input),
  deleteScenario: (adminId, scenarioId) => getDefaultService().deleteScenario(adminId, scenarioId),
};

export const adminScenariosRouter = createAdminScenariosRouter(defaultScenarioService);
