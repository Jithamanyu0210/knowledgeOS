import {
  IActivityRepository,
  IChunkRepository,
  IConversationRepository,
  IDocumentRepository,
  IFlashcardRepository,
  IGraphRepository,
  INoteRepository,
  IPasswordResetRepository,
  IQuizRepository,
  IRevisionRepository,
  ISearchHistoryRepository,
  ISettingsRepository,
  IUsageRepository,
  IUserRepository,
} from './interfaces.js';
import {
  LocalActivityRepository,
  LocalChunkRepository,
  LocalConversationRepository,
  LocalDocumentRepository,
  LocalFlashcardRepository,
  LocalGraphRepository,
  LocalNoteRepository,
  LocalPasswordResetRepository,
  LocalQuizRepository,
  LocalRevisionRepository,
  LocalSearchHistoryRepository,
  LocalSettingsRepository,
  LocalUsageRepository,
  LocalUserRepository,
} from './local/localRepositories.js';

export interface RepositoryContainer {
  users: IUserRepository;
  passwordResets: IPasswordResetRepository;
  documents: IDocumentRepository;
  chunks: IChunkRepository;
  notes: INoteRepository;
  conversations: IConversationRepository;
  graph: IGraphRepository;
  quizzes: IQuizRepository;
  flashcards: IFlashcardRepository;
  revisions: IRevisionRepository;
  activities: IActivityRepository;
  settings: ISettingsRepository;
  usage: IUsageRepository;
  searchHistory: ISearchHistoryRepository;
}

/**
 * Active repository container.
 * Currently uses temporary local JSON repositories (@development-only).
 * Swap implementations here when migrating to MongoDB Atlas.
 */
export const repositories: RepositoryContainer = {
  users: new LocalUserRepository(),
  passwordResets: new LocalPasswordResetRepository(),
  documents: new LocalDocumentRepository(),
  chunks: new LocalChunkRepository(),
  notes: new LocalNoteRepository(),
  conversations: new LocalConversationRepository(),
  graph: new LocalGraphRepository(),
  quizzes: new LocalQuizRepository(),
  flashcards: new LocalFlashcardRepository(),
  revisions: new LocalRevisionRepository(),
  activities: new LocalActivityRepository(),
  settings: new LocalSettingsRepository(),
  usage: new LocalUsageRepository(),
  searchHistory: new LocalSearchHistoryRepository(),
};
