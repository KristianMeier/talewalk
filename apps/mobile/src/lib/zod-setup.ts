import * as z from 'zod/mini';

// Hermes has no `new Function`; zod must not try to compile its parsers.
z.config({ jitless: true });
