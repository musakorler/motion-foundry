import {reviewClaims} from './claim-review.js';

// Recheck the actual production text, even if the caller skipped planning
// or edited a previously reviewed project. Never include source media here.
export function assertClaims(input,language='tr'){
 const review=reviewClaims(input,language);
 if(review.status!=='clear'){
  const error=Error(review.blockers.join(' '));
  error.code='NEEDS_EVIDENCE';
  throw error;
 }
}
