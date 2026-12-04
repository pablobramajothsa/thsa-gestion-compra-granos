// Carga server/.env sin importar desde qué carpeta se arranque el proceso.
// Las variables ya definidas en el entorno tienen prioridad.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env'), quiet: true });
