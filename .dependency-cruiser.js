/** Enforces the Clean Architecture dependency rule: dependencies only point inwards. */
module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      comment: 'Domain must not import other layers or npm packages (no Nest, no Prisma).',
      severity: 'error',
      from: { path: '^src/domain' },
      to: { pathNot: '^src/domain' },
    },
    {
      name: 'application-depends-only-on-domain',
      comment: 'Use cases depend on ports, never on Nest, Prisma or concrete adapters.',
      severity: 'error',
      from: { path: '^src/application' },
      to: { pathNot: '^src/(domain|application)' },
    },
    {
      name: 'adapters-do-not-know-infrastructure',
      severity: 'error',
      from: { path: '^src/adapters' },
      to: { path: '^src/infrastructure' },
    },
    {
      name: 'infrastructure-does-not-import-domain',
      comment:
        'Layer 4 (infrastructure) must never talk directly to Layer 1 (domain).',
      severity: 'error',
      from: { path: '^src/infrastructure' },
      to: { path: '^src/domain' },
    },
    {
      name: 'controllers-do-not-import-domain',
      comment:
        'HTTP controllers depend on Layer 2 use cases and Layer 3 mappers, never directly on Layer 1 domain.',
      severity: 'error',
      from: { path: '^src/adapters/controllers' },
      to: { path: '^src/domain' },
    },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
