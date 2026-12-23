import { NextFunction, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';

export async function getGraph(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const documentId = typeof req.query.documentId === 'string' ? req.query.documentId : undefined;

    const [allNodes, allEdges, documents] = await Promise.all([
      repositories.graph.getNodes(userId),
      repositories.graph.getEdges(userId),
      repositories.documents.findByUser(userId),
    ]);

    const nodes = documentId
      ? allNodes.filter((n) => n.documentIds.includes(documentId))
      : allNodes;

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = allEdges.filter(
      (e) =>
        (!documentId || e.documentId === documentId) &&
        nodeIds.has(e.source) &&
        nodeIds.has(e.target)
    );

    res.status(200).json({
      success: true,
      data: {
        nodes,
        edges,
        documents: documents.filter((d) => d.status === 'Completed').map((d) => ({
          id: d.id,
          title: d.title,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}
