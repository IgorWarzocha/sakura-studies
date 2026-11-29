import { capsule } from 'lakebed/server';

const sakura = capsule({
  name: 'Sakura Studies | Dioramas and Landscapes',
  auth: { requireSignIn: false },
});

export default sakura;
