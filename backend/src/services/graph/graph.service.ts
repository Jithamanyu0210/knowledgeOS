import { v4 as uuidv4 } from 'uuid';
import { repositories } from '../../repositories/index.js';
import { ConceptEdge, ConceptNode } from '../../types/models.js';
import { AppError } from '../../utils/errors.js';
import { geminiService } from '../ai/gemini.service.js';
import { getProcessedDocumentText } from '../documents/processor.service.js';

export async function extractAndSaveDocumentConcepts(
  userId: string,
  documentId: string
): Promise<{ nodesAdded: number; edgesAdded: number }> {
  const doc = await repositories.documents.findById(documentId, userId);
  if (!doc) {
    throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
  }
  if (doc.status !== 'Completed') {
    throw new AppError(
      'Document must finish processing before extracting concepts',
      400,
      'DOCUMENT_NOT_READY'
    );
  }

  const processed = await getProcessedDocumentText(documentId);
  if (!processed || !processed.fullText) {
    throw new AppError('Processed text not found for this document', 404, 'PROCESSED_TEXT_MISSING');
  }

  const extracted = await geminiService.extractConcepts({
    userId,
    documentTitle: doc.title,
    text: processed.fullText,
  });

  const now = new Date().toISOString();
  const labelToNode = new Map<string, ConceptNode>();

  const nodes: ConceptNode[] = extracted.concepts.map((c) => {
    const node: ConceptNode = {
      id: uuidv4(),
      userId,
      label: c.label.trim(),
      description: c.description.trim(),
      category: c.category || 'Concept',
      documentIds: [documentId],
      importance: Math.max(1, Math.min(5, Number(c.importance) || 3)),
      createdAt: now,
    };
    labelToNode.set(node.label.toLowerCase(), node);
    return node;
  });

  const edges: ConceptEdge[] = [];
  for (const rel of extracted.relationships) {
    const src = labelToNode.get(rel.source.trim().toLowerCase());
    const tgt = labelToNode.get(rel.target.trim().toLowerCase());
    if (src && tgt && src.id !== tgt.id) {
      edges.push({
        id: uuidv4(),
        userId,
        source: src.id,
        target: tgt.id,
        relation: rel.relation.trim() || 'relates to',
        documentId,
        createdAt: now,
      });
    }
  }

  await repositories.graph.upsertNodesAndEdges(userId, documentId, nodes, edges);

  await repositories.activities.create({
    id: uuidv4(),
    userId,
    type: 'concepts_extracted',
    title: `Extracted ${nodes.length} concepts from "${doc.title}"`,
    metadata: { documentId, nodesCount: nodes.length, edgesCount: edges.length },
    createdAt: now,
  });

  return { nodesAdded: nodes.length, edgesAdded: edges.length };
}
