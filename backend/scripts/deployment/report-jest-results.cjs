const fs=require('node:fs');
const filename=process.argv[2];
const escape=value=>String(value).replace(/\u001b\[[0-9;]*m/g,'').replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');
if(!filename||!fs.existsSync(filename)){
 console.log('::error title=Backend test report unavailable::The test runner stopped before writing its JSON report. Inspect the integration step for process, resource, or setup errors.');
 process.exitCode=1;
}else{
 const results=JSON.parse(fs.readFileSync(filename,'utf8'));
 console.log(`Backend integration checks: ${results.numPassedTests} passed, ${results.numPendingTests} skipped, ${results.numFailedTests} failed.`);
 for(const suite of (results.testResults||[]).filter(x=>x.status==='failed').slice(0,10)){
  const failures=(suite.assertionResults||[]).filter(x=>x.status==='failed');
  const message=failures.length?failures.map(x=>`${x.fullName}\n${(x.failureMessages||[]).join('\n')}`).join('\n\n'):suite.message;
  console.log(`::error title=Backend integration test failed::${escape((suite.name+'\n'+(message||'Test suite failed.')).slice(0,6000))}`);
 }
}
