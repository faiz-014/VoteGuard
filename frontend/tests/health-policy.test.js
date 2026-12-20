import test from 'node:test'
import assert from 'node:assert/strict'
import { componentStates, isReadyHealth } from '../src/services/healthPolicy.js'

test('public health accepts only the minimal ready response', () => {
  assert.equal(isReadyHealth({status:'UP'}),true)
  for(const body of [null,[],{status:'DOWN'},{status:'UP',database:'UP'},{backend:'UP',database:'UP'}])
    assert.equal(isReadyHealth(body),false)
})
test('authenticated health distinguishes unavailable and unverified components', () => {
  assert.deepEqual(componentStates({backend:'UP',database:'DOWN'}),{backend:'ready',database:'unavailable'})
  assert.deepEqual(componentStates(null),{backend:'unknown',database:'unknown'})
  assert.deepEqual(componentStates({backend:'UP',database:'other'}),{backend:'ready',database:'unknown'})
})
