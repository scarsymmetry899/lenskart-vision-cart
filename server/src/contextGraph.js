'use strict';

const NODES = [
  'shopperFace',
  'prescription',
  'styleConstraints',
  'candidateFrames',
  'storeDelivery',
  'verifiedCart',
  'orderShipping',
];

function emptyGraph() {
  return {
    shopperFace: null,
    prescription: null,
    styleConstraints: { vibe: null, budget: null, city: null, deadline: null, lensType: null },
    candidateFrames: [],
    storeDelivery: null,
    verifiedCart: { items: [], total: 0, verified: false, surprise_fees: 0 },
    orderShipping: null,
    edges: [
      ['shopperFace', 'candidateFrames'],
      ['prescription', 'verifiedCart'],
      ['styleConstraints', 'candidateFrames'],
      ['candidateFrames', 'storeDelivery'],
      ['storeDelivery', 'verifiedCart'],
      ['verifiedCart', 'orderShipping'],
    ],
    updatedAt: new Date().toISOString(),
  };
}

function touch(graph) {
  graph.updatedAt = new Date().toISOString();
  return graph;
}

function snapshot(graph) {
  return {
    nodes: NODES.map((id) => ({ id, value: graph[id] })),
    edges: graph.edges,
    updatedAt: graph.updatedAt,
  };
}

module.exports = { NODES, emptyGraph, touch, snapshot };
