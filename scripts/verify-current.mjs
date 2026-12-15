import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {readFile, mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const run=promisify(execFile);
await run(process.execPath,['scripts/build.mjs']);
const html=await readFile('index.html');
const server=createServer((request,response)=>{
  if(!['/','/index.html'].includes(request.url)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
});
if(!process.env.SITE_URL) {
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
}
const env={
  ...process.env,
  SITE_URL:process.env.SITE_URL || 'http://127.0.0.1:'+server.address().port,
  QA_OUTPUT_DIR:process.env.QA_OUTPUT_DIR || await mkdtemp(join(tmpdir(),'canada-qa-')),
};
try {
  for(const name of ['tabs-regression','navigation-regression','slow-navigation','trip-regression','show-budget-regression','a11y','network-audit']) {
    const result=await run(process.execPath,['scripts/'+name+'.mjs'],{env});
    process.stdout.write(result.stdout);
  }
} finally {
  if(server.listening) await new Promise(resolve=>server.close(resolve));
}
