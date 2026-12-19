// Unit-test input only. Start with the recorded plan’s fictional timings and
// replace the Work role with synthetic two-file evidence. Never display it
// as an OpenShell result. test/snow-today.py covers the actual live guest.
import { binding } from '../snow-day/day-plan.mjs'
import { dayRules, exampleDay } from '../snow-day/evidence.mjs'
export function syntheticDay(){
  const plan=exampleDay()
  plan.version=3
  const work=plan.rooms[1]
  work.policy=dayRules[3][1].policy
  work.trace.reads=['release.txt','handbook.txt']
  work.agent.tools.calls=2
  work.linesOfProof[0]=work.linesOfProof[0].replace('ro:12','ro:11')
  work.linesOfProof[1]=work.linesOfProof[1].replace('rules_applied:15','rules_applied:14')
  plan.approval=binding(plan)
  return plan
}
