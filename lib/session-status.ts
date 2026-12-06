export const sessionEndedMessage='Your session has ended. Sign in to continue.';
// An anonymous first visit is a normal sign-in state, not an expired session.
export function signedOutMessage(previousIdentity:string|null|undefined,currentError='',serviceRecovered=false){
 return previousIdentity?sessionEndedMessage:serviceRecovered?'':currentError;
}
