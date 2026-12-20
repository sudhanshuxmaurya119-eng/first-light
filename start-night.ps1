# Keep Windows awake for this process lifetime without changing power settings.
$ErrorActionPreference='Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class FirstLightPower {
 [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);
}
"@
try {
 if([FirstLightPower]::SetThreadExecutionState(2147483649) -eq 0){throw 'Unable to request awake state'}
 & node.exe shift.mjs --night
 exit $LASTEXITCODE
} finally {
 [void][FirstLightPower]::SetThreadExecutionState(2147483648)
}
