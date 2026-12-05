/*
 * Stand-ins for react-google-login and react-facebook-login: the buttons look
 * the same but sign in with a fictional demo profile instead of opening the
 * provider's popup.
 */
import React from 'react';
import Axios from 'axios';

const googleProfile = {
  getId: () => 'google-demo-1',
  getEmail: () => 'google.player@demo.selectstart.gg',
  getImageUrl: () => '',
  getName: () => 'Google Player',
  getGivenName: () => 'Google',
  getFamilyName: () => 'Player',
};

export const GoogleLogin = ({ onSuccess, className, children, buttonText, render, disabled }) => {
  const onClick = () => onSuccess && onSuccess({ getBasicProfile: () => googleProfile, profileObj: { email: googleProfile.getEmail() }, tokenId: 'demo' });
  if (render) return render({ onClick, disabled });
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled}>
      {children || buttonText || 'Sign in with Google'}
    </button>
  );
};
export const GoogleLogout = ({ onLogoutSuccess, className, children, buttonText }) => (
  <button type="button" className={className} onClick={() => onLogoutSuccess && onLogoutSuccess()}>
    {children || buttonText || 'Logout'}
  </button>
);
export const useGoogleLogin = ({ onSuccess }) => ({ signIn: () => onSuccess && onSuccess({ getBasicProfile: () => googleProfile }), loaded: true });
export const useGoogleLogout = ({ onLogoutSuccess }) => ({ signOut: () => onLogoutSuccess && onLogoutSuccess(), loaded: true });

const fbResponse = { userID: 'facebook-demo-1', email: 'facebook.player@demo.selectstart.gg', name: 'Facebook Player', picture: { data: { url: '' } }, accessToken: 'demo' };

export default class FacebookLogin extends React.Component {
  focus() {}
  click = () => {
    const { callback } = this.props;
    try {
      if (callback) callback(fbResponse);
    } catch (e) {
      // the original login page's Facebook callback references an undefined
      // helper; fall back to the same API call the Google flow makes
      Axios.post('/api/auth/apilogin', { type: 'facebook', id: fbResponse.userID, email: fbResponse.email, image: '', username: fbResponse.email.split('@')[0] })
        .then((res) => {
          if (res.data) location.reload();
        })
        .catch(() => {});
    }
  };
  render() {
    const { cssClass, textButton, icon, render, isDisabled } = this.props;
    if (render) return render({ onClick: this.click, isDisabled });
    return (
      <button type="button" className={cssClass || 'kep-login-facebook'} onClick={this.click} disabled={isDisabled}>
        {icon}
        {textButton || 'Login with Facebook'}
      </button>
    );
  }
}
